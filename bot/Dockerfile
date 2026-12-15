# KURGAN 06 | OFFICIAL BOT — 24/7 Production Container (Render / Railway / Koyeb / Fly.io)
FROM python:3.11-slim

WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PORT=8080

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY main.py .

EXPOSE 8080
CMD ["python", "main.py"]
