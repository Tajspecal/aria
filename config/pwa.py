from django.conf import settings
from django.http import FileResponse


def service_worker(request):
    worker_path = (
        settings.BASE_DIR / 'static' / 'interface' / 'pwa' / 'service-worker.js'
    )
    response = FileResponse(
        worker_path.open('rb'),
        content_type='application/javascript; charset=utf-8',
    )
    response['Service-Worker-Allowed'] = '/'
    response['Cache-Control'] = 'no-cache'
    response['X-Content-Type-Options'] = 'nosniff'
    return response


def assetlinks(request):
    assetlinks_path = (
        settings.BASE_DIR / 'static' / '.well-known' / 'assetlinks.json'
    )
    return FileResponse(
        assetlinks_path.open('rb'),
        content_type='application/json',
    )
