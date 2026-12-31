FROM python:3.10-slim

WORKDIR /code

# Cài đặt git và build-essential
RUN apt-get update && apt-get install -y \
    build-essential \
    git \
    libgl1 \
    libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

COPY ./requirements.txt /code/requirements.txt
RUN pip install --no-cache-dir --upgrade -r /code/requirements.txt

COPY api.py ./
COPY ai_service/ ./ai_service/
COPY data/ ./data/
COPY models/yolov26-traffic-sign/ ./models/yolov26-traffic-sign/

CMD ["uvicorn", "api:app", "--host", "0.0.0.0", "--port", "7860"]
