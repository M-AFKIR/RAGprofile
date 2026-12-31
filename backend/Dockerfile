FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:latest /uv /uvx /bin/

RUN useradd -m -u 1000 user
USER user
ENV HOME=/home/user \
    PATH="/home/user/.local/bin:$PATH"

WORKDIR /home/user/app

COPY --chown=user pyproject.toml uv.lock README.md ./
COPY --chown=user src ./src

RUN uv sync --frozen --no-dev

EXPOSE 7860
CMD ["sh", "-c", "/home/user/app/.venv/bin/uvicorn backend.api:app --host 0.0.0.0 --port ${PORT:-7860}"]
