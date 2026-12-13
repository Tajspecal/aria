from datetime import timedelta

from django.utils import timezone


PRESENCE_WINDOW = timedelta(minutes=2)


def is_online(last_seen_at, now=None):
    return bool(
        last_seen_at
        and last_seen_at >= (now or timezone.now()) - PRESENCE_WINDOW
    )
