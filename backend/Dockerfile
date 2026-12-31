FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

WORKDIR /app
COPY pyproject.toml uv.lock README.md ./
COPY src ./src

RUN uv sync --frozen --no-dev

EXPOSE 8000
CMD ["sh", "-c", "uv run uvicorn backend.api:app --host 0.0.0.0 --port ${PORT:-8000}"]