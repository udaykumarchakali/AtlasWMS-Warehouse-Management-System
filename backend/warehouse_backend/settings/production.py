"""
Production deployment settings for warehouse_backend (Render + PostgreSQL + Vercel HTTPS).
"""

import os

from django.core.exceptions import ImproperlyConfigured

from .base import *  # noqa: F401, F403
from .base import (
    HAS_WHITENOISE,
    REST_FRAMEWORK,
    build_databases,
    build_simple_jwt,
    parse_bool,
    parse_csv,
    parse_positive_int,
)

DEBUG = False

SECRET_KEY = os.environ.get('DJANGO_SECRET_KEY', '').strip()
if not SECRET_KEY:
    raise ImproperlyConfigured(
        'DJANGO_SECRET_KEY environment variable must be set in production.'
    )

_configured_hosts = parse_csv(
    os.environ.get('DJANGO_ALLOWED_HOSTS'),
    default=[],
)
_render_hostname = os.environ.get('RENDER_EXTERNAL_HOSTNAME', '').strip()
if _render_hostname and _render_hostname not in _configured_hosts:
    _configured_hosts.append(_render_hostname)

if not _configured_hosts:
    raise ImproperlyConfigured(
        'DJANGO_ALLOWED_HOSTS (or RENDER_EXTERNAL_HOSTNAME) must be set in production.'
    )
ALLOWED_HOSTS = _configured_hosts

_db_ssl_require = parse_bool(
    os.environ.get('DJANGO_DB_SSL_REQUIRE'),
    default=True,
)
DATABASES = build_databases(ssl_require=_db_ssl_require)

REST_FRAMEWORK = {
    **REST_FRAMEWORK,
    'DEFAULT_RENDERER_CLASSES': [
        'rest_framework.renderers.JSONRenderer',
    ],
}

SIMPLE_JWT = build_simple_jwt(SECRET_KEY)

CORS_ALLOWED_ORIGINS = parse_csv(
    os.environ.get('DJANGO_CORS_ALLOWED_ORIGINS'),
    default=[],
)

_csrf_origins = parse_csv(
    os.environ.get('DJANGO_CSRF_TRUSTED_ORIGINS'),
    default=[],
)
if _render_hostname:
    _render_origin = f'https://{_render_hostname}'
    if _render_origin not in _csrf_origins:
        _csrf_origins.append(_render_origin)
CSRF_TRUSTED_ORIGINS = _csrf_origins

if HAS_WHITENOISE:
    STORAGES = {
        'default': {
            'BACKEND': 'django.core.files.storage.FileSystemStorage',
        },
        'staticfiles': {
            'BACKEND': 'whitenoise.storage.CompressedManifestStaticFilesStorage',
        },
    }

# HTTPS & browser security hardening behind reverse proxy (Render)
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')
SECURE_SSL_REDIRECT = parse_bool(
    os.environ.get('DJANGO_SECURE_SSL_REDIRECT'),
    default=True,
)
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
SECURE_HSTS_SECONDS = parse_positive_int(
    os.environ.get('DJANGO_SECURE_HSTS_SECONDS'),
    default=31536000,
)
SECURE_HSTS_INCLUDE_SUBDOMAINS = True
SECURE_HSTS_PRELOAD = True
SECURE_CONTENT_TYPE_NOSNIFF = True
