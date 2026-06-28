FROM python:3.11-slim
WORKDIR /app

RUN apt-get update \
 && apt-get install -y --no-install-recommends gcc \
 && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY features.py .
COPY train.py .
COPY make_figures.py .
COPY app.py .
COPY init_model.py .

RUN mkdir -p /app/model

EXPOSE 5001

CMD ["sh", "-c", "python init_model.py && python app.py"]
