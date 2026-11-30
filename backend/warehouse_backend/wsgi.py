"""
WSGI config for warehouse_backend project.
"""

import os

from django.core.wsgi import get_wsgi_application

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'warehouse_backend.settings')

application = get_wsgi_application()
