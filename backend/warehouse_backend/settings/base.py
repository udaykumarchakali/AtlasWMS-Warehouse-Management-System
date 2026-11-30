"""
Base Django settings shared between local development (SQLite)
and production deployment (PostgreSQL + HTTPS + WhiteNoise).
"""

import os
from datetime import timedelta
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured

try:
    import dj_database_url
except ImportError:  # pragma: no cover - optional in SQLite-only local setups
    dj_database_url = None

try:
    import whitenoise  # noqa: F401

    HAS_WHITENOISE = True
except ImportError:  # pragma: no cover - optional before production deps install
    HAS_WHITENOISE = False


# Points to backend/ directory
BASE_DIR = Path(__file__).resolve().parent.parent.parent


def parse_bool(value: str | None, default: bool = False) -> bool:
    if value is None or not value.strip():
        return default
    return value.strip().lower() in {'1', 'true', 'yes', 'on'}


def parse_csv(value: str | None, default: list[str]) -> list[str]:
    if not value:
        return default
    items = [item.strip() for item in value.split(',') if item.strip()]
    return items or default


def parse_positive_int(value: str | None, default: int) -> int:
    if not value:
        return default
    try:
        parsed = int(value.strip())
        return parsed if parsed > 0 else default
    except ValueError:
        return default


def build_sqlite_database() -> dict:
    sqlite_filename = os.path.basename(
        os.environ.get('SQLITE_DB_NAME', 'db.sqlite3').strip() or 'db.sqlite3'
    )
    return {
        'ENGINE': 'django.db.backends.sqlite3',
        'NAME': BASE_DIR / sqlite_filename,
    }


def build_databases(ssl_require: bool = False) -> dict:
    database_url = os.environ.get('DATABASE_URL', '').strip()
    if database_url:
        if dj_database_url is None:
            raise ImproperlyConfigured(
                'dj-database-url must be installed when DATABASE_URL is configured.'
            )
        return {
            'default': dj_database_url.parse(
                database_url,
                conn_max_age=600,
                conn_health_checks=True,
                ssl_require=ssl_require,
            )
        }
    return {'default': build_sqlite_database()}


INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    # Third-party apps
    'rest_framework',
    'rest_framework_simplejwt',
    'corsheaders',
    # Local apps
    'warehouse.apps.WarehouseConfig',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    *(
        ['whitenoise.middleware.WhiteNoiseMiddleware']
        if HAS_WHITENOISE
        else []
    ),
    'corsheaders.middleware.CorsMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'warehouse_backend.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'warehouse_backend.wsgi.application'
ASGI_APPLICATION = 'warehouse_backend.asgi.application'

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]

LANGUAGE_CODE = 'en-us'
TIME_ZONE = os.environ.get('DJANGO_TIME_ZONE', 'UTC').strip() or 'UTC'
USE_I18N = True
USE_TZ = True

STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ],
    'DEFAULT_RENDERER_CLASSES': [
        'rest_framework.renderers.JSONRenderer',
    ],
    'DEFAULT_PARSER_CLASSES': [
        'rest_framework.parsers.JSONParser',
    ],
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 50,
}

JWT_ACCESS_MINUTES = parse_positive_int(
    os.environ.get('JWT_ACCESS_TOKEN_MINUTES'),
    default=30,
)
JWT_REFRESH_DAYS = parse_positive_int(
    os.environ.get('JWT_REFRESH_TOKEN_DAYS'),
    default=1,
)


def build_simple_jwt(signing_key: str) -> dict:
    return {
        'ACCESS_TOKEN_LIFETIME': timedelta(minutes=JWT_ACCESS_MINUTES),
        'REFRESH_TOKEN_LIFETIME': timedelta(days=JWT_REFRESH_DAYS),
        'ROTATE_REFRESH_TOKENS': False,
        'UPDATE_LAST_LOGIN': True,
        'ALGORITHM': 'HS256',
        'SIGNING_KEY': signing_key,
        'AUTH_HEADER_TYPES': ('Bearer',),
        'USER_ID_FIELD': 'id',
        'USER_ID_CLAIM': 'user_id',
    }


CORS_ALLOW_CREDENTIALS = True
