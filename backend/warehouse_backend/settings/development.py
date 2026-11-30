"""
Local development settings for warehouse_backend.
Uses SQLite by default and allows local React dev origins (localhost:3000 / 127.0.0.1:3000).
"""

import os
import secrets

from .base import *  # noqa: F401, F403
from .base import (
    REST_FRAMEWORK,
    build_databases,
    build_simple_jwt,
    parse_csv,
)

DEBUG = True

SECRET_KEY = (
    os.environ.get('DJANGO_SECRET_KEY', '').strip()
    or secrets.token_urlsafe(50)
)

ALLOWED_HOSTS = parse_csv(
    os.environ.get('DJANGO_ALLOWED_HOSTS'),
    default=['localhost', '127.0.0.1'],
)

DATABASES = build_databases(ssl_require=False)

REST_FRAMEWORK = {
    **REST_FRAMEWORK,
    'DEFAULT_RENDERER_CLASSES': [
        'rest_framework.renderers.JSONRenderer',
        'rest_framework.renderers.BrowsableAPIRenderer',
    ],
}

SIMPLE_JWT = build_simple_jwt(SECRET_KEY)

CORS_ALLOWED_ORIGINS = parse_csv(
    os.environ.get('DJANGO_CORS_ALLOWED_ORIGINS'),
    default=[
        'http://localhost:3000',
        'http://127.0.0.1:3000',
    ],
)

CSRF_TRUSTED_ORIGINS = parse_csv(
    os.environ.get('DJANGO_CSRF_TRUSTED_ORIGINS'),
    default=[
        'http://localhost:3000',
        'http://127.0.0.1:3000',
    ],
)
