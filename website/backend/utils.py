import time
import redis
import os
from sqlalchemy import create_engine
from sqlalchemy.exc import OperationalError
from database import engine
from models import Base

def wait_for_db(max_retries=10, delay=2):
    print("Checking database connection...")
    for i in range(max_retries):
        try:
            # Try to connect and create tables
            Base.metadata.create_all(bind=engine)
            print("Database is ready and tables created.")
            return True
        except OperationalError as e:
            print(f"Database not ready (attempt {i+1}/{max_retries})...")
            time.sleep(delay)
    print("Could not connect to database.")
    return False

def wait_for_redis(redis_url, max_retries=10, delay=2):
    print(f"Checking Redis connection at {redis_url}...")
    r = redis.from_url(redis_url)
    for i in range(max_retries):
        try:
            r.ping()
            print("Redis is ready.")
            return r
        except redis.ConnectionError:
            print(f"Redis not ready (attempt {i+1}/{max_retries})...")
            time.sleep(delay)
    print("Could not connect to Redis.")
    return None
