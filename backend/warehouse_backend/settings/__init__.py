"""
Environment-aware Django settings loader for warehouse_backend.

Defaults to development settings for local evaluation (`DJANGO_DEBUG=True`),
and switches to production settings when:
- DJANGO_ENV=production
- or DJANGO_DEBUG=False
- or RENDER=true (Render hosting runtime)
"""

import os
from pathlib import Path

try:
    from dotenv import load_dotenv
except ImportError:  # pragma: no cover - optional before dependencies are installed
    load_dotenv = None

_BASE_DIR = Path(__file__).resolve().parent.parent.parent
if load_dotenv is not None:
    load_dotenv(_BASE_DIR / '.env')

_django_env = os.environ.get('DJANGO_ENV', '').strip().lower()
_debug_raw = os.environ.get('DJANGO_DEBUG', '').strip().lower()
_is_render = os.environ.get('RENDER', '').strip().lower() in {'1', 'true', 'yes'}

if _django_env == 'production' or _debug_raw in {'0', 'false', 'no', 'off'} or (
    _is_render and _debug_raw not in {'1', 'true', 'yes', 'on'}
):
    from .production import *  # noqa: F401, F403
else:
    from .development import *  # noqa: F401, F403
