FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY claimshield ./claimshield
COPY extractors ./extractors
COPY alembic.ini .
COPY migrations ./migrations
# The non-root user cannot write __pycache__, so compile now: without it every
# extraction subprocess recompiles the code (about 15 s) and hits its timeout.
RUN python -m compileall -q claimshield extractors migrations
# Run without root (review L5). /ipc holds the arbiter socket; a new named
# volume mounted there takes this owner.
RUN useradd --system --uid 10001 --no-create-home claimshield \
    && mkdir /ipc && chown claimshield /ipc
USER 10001
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn claimshield.api:app --no-access-log --no-server-header --host 0.0.0.0 --port 8000"]
