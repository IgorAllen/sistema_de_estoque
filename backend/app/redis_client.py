import redis
import json
import logging
from .config import settings

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("modastock_redis")

try:
    redis_client = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True)
    redis_client.ping()
    logger.info("Conectado ao Redis com sucesso!")
except Exception as e:
    logger.error(f"Falha ao conectar no Redis: {e}. O sistema funcionará com fallback em memória/banco.")
    redis_client = None

def get_cache(key: str):
    if not redis_client:
        return None
    try:
        data = redis_client.get(key)
        return json.loads(data) if data else None
    except Exception as e:
        logger.error(f"Erro ao ler cache do Redis: {e}")
        return None

def set_cache(key: str, value, expire_seconds: int = 300):
    if not redis_client:
        return
    try:
        redis_client.set(key, json.dumps(value), ex=expire_seconds)
    except Exception as e:
        logger.error(f"Erro ao gravar cache no Redis: {e}")

def delete_cache(key: str):
    if not redis_client:
        return
    try:
        redis_client.delete(key)
    except Exception as e:
        logger.error(f"Erro ao deletar cache no Redis: {e}")

def delete_cache_pattern(pattern: str):
    if not redis_client:
        return
    try:
        keys = redis_client.keys(pattern)
        if keys:
            redis_client.delete(*keys)
    except Exception as e:
        logger.error(f"Erro ao deletar chaves por padrão no Redis: {e}")
