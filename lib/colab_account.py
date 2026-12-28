#!/usr/bin/env python3
"""Read-only Colab account data for the DSH Antigravity console.

This helper runs with the same Python environment as the installed
``google-colab-cli`` package. It reuses the CLI's authentication session to
read the account's compute-unit balance and accelerator eligibility from the
same backend endpoint as ``colab usage``.

Only an allowlist of account fields is printed as JSON. Tokens, request
headers, account identifiers, and raw response bodies never reach stdout.
"""

import json
import sys


ACCOUNT_URL = "https://colab.research.google.com/tun/m/ccu-info"
TIMEOUT_SECONDS = 12
MAX_ITEMS = 32
MAX_CODE_LENGTH = 24


def emit(payload):
    sys.stdout.write(
        json.dumps(payload, ensure_ascii=True, separators=(",", ":")) + "\n"
    )


def accelerator_codes(value):
    """Return a bounded, normalized copy of an accelerator-code list.

    ``None`` means the backend did not provide a usable list; callers omit the
    field so the console can label it "not provided" instead of falsely
    claiming there are no eligible or excluded models.
    """
    if not isinstance(value, list):
        return None
    result = []
    for item in value:
        if not isinstance(item, str):
            continue
        code = item.strip().upper()
        if not code or len(code) > MAX_CODE_LENGTH:
            continue
        if code not in result:
            result.append(code)
        if len(result) >= MAX_ITEMS:
            break
    return result


def main():
    try:
        from colab_cli.auth import get_credentials
    except Exception:
        emit({"ok": False, "reason": "missing"})
        return

    try:
        session = get_credentials()
        response = session.get(
            ACCOUNT_URL,
            params={"authuser": "0"},
            headers={"Accept": "application/json"},
            timeout=TIMEOUT_SECONDS,
        )
    except Exception:
        emit({"ok": False, "reason": "unavailable"})
        return

    if not response.ok:
        status = getattr(response, "status_code", None)
        emit(
            {
                "ok": False,
                "reason": "http",
                "httpStatus": status if isinstance(status, int) else None,
            }
        )
        return

    try:
        text = response.text or ""
        if text.startswith(")]}'"):
            text = text[4:].lstrip()
        data = json.loads(text)
        if not isinstance(data, dict):
            raise ValueError("unexpected account response")

        payload = {
            "ok": True,
            "currentBalance": data.get("currentBalance"),
            "consumptionRateHourly": data.get("consumptionRateHourly"),
            "assignmentsCount": data.get("assignmentsCount"),
        }
        for field in (
            "eligibleGpus",
            "ineligibleGpus",
            "eligibleTpus",
            "ineligibleTpus",
        ):
            codes = accelerator_codes(data.get(field))
            if codes is not None:
                payload[field] = codes
        emit(payload)
    except Exception:
        emit({"ok": False, "reason": "malformed"})


if __name__ == "__main__":
    main()
