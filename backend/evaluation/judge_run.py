"""Run the public coverage-triage benchmark against a new offline Docker project."""
import hashlib
import json
import os
from pathlib import Path
import secrets
import subprocess
from uuid import uuid4


def main():
    root = Path(__file__).resolve().parents[2]
    token = secrets.token_hex(32)
    project = "cs-eval-" + uuid4().hex[:12]
    compose = ["docker", "compose", "--project-name", project, "--env-file", os.devnull,
               "-f", "compose.yaml", "-f", "compose.triage.yaml"]
    env = dict(os.environ, POSTGRES_PASSWORD=secrets.token_hex(24), API_PORT="0",
               GEMINI_API_KEY="", GEMINI_MODEL="", GEMINI_FALLBACK_MODEL="",
               FRAUD_CONFIG_JSON="", PIPELINE_LIMITS_JSON="", AUTO_SETTLEMENT_LIMIT_EUR="",
               CLAIMSHIELD_EVAL_TOKEN=token,
               INVESTIGATOR_GRANTS_JSON=json.dumps({"evaluator": {
                   "sha256": hashlib.sha256(token.encode()).hexdigest(),
                   "claims": ["*"], "reviewer": True}}))

    def run(*args):
        return subprocess.run([*compose, *args], env=env, cwd=root, check=True)

    try:
        run("up", "--build", "-d", "--wait", "worker")
        run("run", "--build", "--rm", "-T", "evaluator")
    finally:
        run("down", "-v", "--remove-orphans")


if __name__ == "__main__":
    main()
