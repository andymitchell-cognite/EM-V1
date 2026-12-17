"""Create the Project Progress data model with the Cognite SDK, then load synthetic weekly progress.

The model matches the Toolkit module in ../data_modeling (spaces, ProgressRecord container and view,
dm_project_progress data model). Every write is an upsert, so the script is safe to re-run.

Covers 26 weeks of history (plan + forecast + actual) and 26 weeks ahead (plan + forecast).
All values are cumulative percent complete (0-100) per discipline.

Usage (from the repo root, credentials read from .env):
    .venv/bin/python modules/datamodels/project_progress/scripts/load_synthetic_progress.py [--dry-run] [--skip-model]
"""

from __future__ import annotations

import argparse
import math
import os
import random
from datetime import date, timedelta
from pathlib import Path

from dotenv import load_dotenv

SCHEMA_SPACE = "sp_project_progress"
INSTANCE_SPACE = "inst_project_progress"
VIEW = ("ProgressRecord", "v1")
DATA_MODEL = ("dm_project_progress", "v1")
PROJECT_CODE = "HO-LNGC-2401"
WEEKS_BACK = 26
WEEKS_AHEAD = 26

# discipline: (weight, planned start fraction, planned end fraction, performance factor, forecast slip in weeks)
# Fractions are positions within the 52-week window. Performance < 1 means behind plan.
DISCIPLINES = {
    "Engineering": (0.15, 0.00, 0.55, 1.03, 0),
    "Procurement": (0.15, 0.05, 0.70, 0.95, 2),
    "Hull Construction": (0.25, 0.15, 0.90, 0.90, 4),
    "Piping": (0.15, 0.30, 0.95, 0.85, 5),
    "Electrical & Instrumentation": (0.15, 0.40, 1.00, 0.92, 3),
    "Commissioning": (0.15, 0.70, 1.00, 1.00, 4),
}


def s_curve(t: float, start: float, end: float) -> float:
    """Normalised logistic S-curve: 0 at start, 100 at end."""
    if t <= start:
        return 0.0
    if t >= end:
        return 100.0
    x = (t - start) / (end - start)
    k = 7.0
    lo, hi = 1 / (1 + math.exp(k / 2)), 1 / (1 + math.exp(-k / 2))
    return 100.0 * (1 / (1 + math.exp(-k * (x - 0.5))) - lo) / (hi - lo)


def build_rows(today: date) -> list[dict]:
    rng = random.Random(42)
    this_monday = today - timedelta(days=today.weekday())
    first = this_monday - timedelta(weeks=WEEKS_BACK)
    dates = [first + timedelta(weeks=i) for i in range(WEEKS_BACK + WEEKS_AHEAD + 1)]
    n = len(dates) - 1
    rows: list[dict] = []
    for disc, (weight, start, end, perf, slip) in DISCIPLINES.items():
        actual_prev = 0.0
        last_actual = 0.0
        last_idx = 0
        disc_rows = []
        for i, d in enumerate(dates):
            t = i / n
            plan = s_curve(t, start, end)
            actual = None
            if d <= today:
                noisy = plan * perf * (1 + rng.uniform(-0.03, 0.03))
                actual = min(100.0, max(actual_prev, noisy))
                actual_prev = actual
                last_actual, last_idx = actual, i
            disc_rows.append({"date": d, "plan": plan, "actual": actual, "i": i})
        # Forecast: equal to actual in the past; from the latest actual, follow the remaining
        # planned S-curve shape stretched to the slipped finish.
        slip_end = end + slip / n
        plan_at_last = s_curve(last_idx / n, start, slip_end)
        for r in disc_rows:
            if r["actual"] is not None:
                fc = r["actual"]
            else:
                shape = s_curve(r["i"] / n, start, slip_end)
                if plan_at_last >= 100:
                    fc = 100.0
                else:
                    frac = (shape - plan_at_last) / (100 - plan_at_last)
                    fc = last_actual + (100 - last_actual) * max(0.0, frac)
            rows.append(
                {
                    "externalId": f"{PROJECT_CODE}:{disc.lower().replace(' & ', '-').replace(' ', '-')}:{r['date'].isoformat()}",
                    "projectCode": PROJECT_CODE,
                    "discipline": disc,
                    "reportingDate": r["date"].isoformat(),
                    "disciplineWeight": weight,
                    "planPercent": round(r["plan"], 2),
                    "forecastPercent": round(min(100.0, fc), 2),
                    "actualPercent": None if r["actual"] is None else round(r["actual"], 2),
                }
            )
    return rows


def ensure_data_model(client) -> None:  # client: CogniteClient
    """Create or update the spaces, container, view and data model."""
    from cognite.client.data_classes.data_modeling import (
        ContainerApply,
        ContainerId,
        ContainerPropertyApply,
        DataModelApply,
        Date,
        Float64,
        MappedPropertyApply,
        SpaceApply,
        Text,
        ViewApply,
        ViewId,
    )
    from cognite.client.data_classes.data_modeling.containers import BTreeIndexApply

    dm = client.data_modeling
    dm.spaces.apply(
        [
            SpaceApply(SCHEMA_SPACE, name="Project Progress schema",
                       description="Containers, views and data model for project progress (S-curve) tracking."),
            SpaceApply(INSTANCE_SPACE, name="Project Progress instances",
                       description="Progress records (plan / forecast / actual) per discipline and reporting period."),
        ]
    )

    container_id = ContainerId(SCHEMA_SPACE, "ProgressRecord")
    props = {
        "projectCode": ContainerPropertyApply(Text(), nullable=False, name="Project code"),
        "discipline": ContainerPropertyApply(Text(), nullable=False, name="Discipline"),
        "reportingDate": ContainerPropertyApply(Date(), nullable=False, name="Reporting date"),
        "disciplineWeight": ContainerPropertyApply(
            Float64(), name="Discipline weight",
            description="Share of total project scope (0-1) used to roll disciplines up to an overall S-curve."),
        "planPercent": ContainerPropertyApply(Float64(), name="Plan (cumulative %)"),
        "forecastPercent": ContainerPropertyApply(Float64(), name="Forecast (cumulative %)"),
        "actualPercent": ContainerPropertyApply(Float64(), name="Actual (cumulative %)",
                                           description="Empty for future reporting dates."),
    }
    dm.containers.apply(
        ContainerApply(
            space=SCHEMA_SPACE,
            external_id=container_id.external_id,
            name="ProgressRecord",
            used_for="node",
            description="One progress measurement for one discipline of one project at one reporting date. "
            "Plan, forecast and actual are cumulative percent complete (0-100) for that discipline.",
            properties=props,
            indexes={"projectDate": BTreeIndexApply(properties=["projectCode", "reportingDate"], cursorable=True)},
        )
    )

    view_id = ViewId(SCHEMA_SPACE, *VIEW)
    dm.views.apply(
        ViewApply(
            space=SCHEMA_SPACE,
            external_id=view_id.external_id,
            version=view_id.version,
            name="Progress record",
            description="Cumulative plan / forecast / actual percent complete per discipline and reporting date.",
            properties={name: MappedPropertyApply(container_id, name) for name in props},
        )
    )
    dm.data_models.apply(
        DataModelApply(
            space=SCHEMA_SPACE,
            external_id=DATA_MODEL[0],
            version=DATA_MODEL[1],
            name="Project Progress",
            description="Project progress tracking (plan, forecast, actual) for S-curve reporting.",
            views=[view_id],
        )
    )
    print(f"Data model {SCHEMA_SPACE}:{DATA_MODEL[0]}:{DATA_MODEL[1]} is in place")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true")
    parser.add_argument("--skip-model", action="store_true", help="Only load data; do not create the model")
    parser.add_argument("--today", type=date.fromisoformat, default=date.today())
    args = parser.parse_args()

    rows = build_rows(args.today)
    print(f"Generated {len(rows)} records, {rows[0]['reportingDate']} .. {rows[-1]['reportingDate']}")
    if args.dry_run:
        for r in rows[20:30]:
            print(r)
        return

    from cognite.client import ClientConfig, CogniteClient
    from cognite.client.credentials import OAuthClientCredentials
    from cognite.client.data_classes.data_modeling import NodeApply, NodeOrEdgeData, ViewId

    load_dotenv(Path(__file__).resolve().parents[4] / ".env")
    creds = OAuthClientCredentials(
        token_url=os.environ["IDP_TOKEN_URL"],
        client_id=os.environ["IDP_CLIENT_ID"],
        client_secret=os.environ["IDP_CLIENT_SECRET"],
        scopes=os.environ["IDP_SCOPES"].split(","),
    )
    client = CogniteClient(
        ClientConfig(
            client_name="project-progress-loader",
            project=os.environ["CDF_PROJECT"],
            base_url=os.environ["CDF_URL"],
            credentials=creds,
        )
    )
    if not args.skip_model:
        ensure_data_model(client)

    view_id = ViewId(SCHEMA_SPACE, *VIEW)
    nodes = [
        NodeApply(
            space=INSTANCE_SPACE,
            external_id=r["externalId"],
            sources=[NodeOrEdgeData(view_id, {k: v for k, v in r.items() if k != "externalId"})],
        )
        for r in rows
    ]
    for i in range(0, len(nodes), 500):
        client.data_modeling.instances.apply(nodes[i : i + 500], replace=True)
    print(f"Loaded {len(nodes)} nodes into {INSTANCE_SPACE}")


if __name__ == "__main__":
    main()
