from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.http import require_http_methods

from users.models import ChannelSubscription

from .models import Channel, ChannelComment, ChannelPost
from .api_common import (
    MAX_MESSAGE_LENGTH,
    _api_login_required,
    _display_name,
    _json_body,
    _text,
)


@require_http_methods(['POST'])
@_api_login_required
def create_channel_post(request, channel_id):
    channel = Channel.objects.filter(
        pk=channel_id,
        is_active=True,
    ).first()
    if channel is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_channel')},
            status=404,
        )
    if not request.user.is_superuser and channel.administrator_id != request.user.pk:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_channel_admin')},
            status=403,
        )

    body = _json_body(request)
    if body is None or not isinstance(body.get('content'), str):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )
    content = body['content'].strip()
    if not content:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_empty')},
            status=400,
        )
    if len(content) > MAX_MESSAGE_LENGTH:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_long')},
            status=400,
        )

    post = ChannelPost.objects.create(
        channel=channel,
        sender=_display_name(request.user),
        text=content,
    )
    return JsonResponse({
        'post_id': post.post_id,
        'text': post.text,
        'status': 'published',
    }, status=201)


@require_http_methods(['POST'])
@_api_login_required
def create_channel_comment(request, channel_id, post_id):
    post = ChannelPost.objects.select_related(
        'channel',
    ).filter(
        channel_id=channel_id,
        channel__is_active=True,
        post_id=post_id,
        is_published=True,
    ).first()
    if post is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_post')},
            status=404,
        )
    is_channel_admin = (
        request.user.is_superuser
        or post.channel.administrator_id == request.user.pk
    )
    is_subscribed = ChannelSubscription.objects.filter(
        user=request.user,
        channel_id=channel_id,
    ).exists()
    if not is_channel_admin and not is_subscribed:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_comment_subscription')},
            status=403,
        )

    body = _json_body(request)
    if body is None or not isinstance(body.get('content'), str):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )
    content = body['content'].strip()
    if not content:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_empty')},
            status=400,
        )
    if len(content) > 1000:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_comment_long')},
            status=400,
        )

    comment = ChannelComment.objects.create(
        channel_id=channel_id,
        post_id=post_id,
        user=request.user,
        content=content,
    )
    profile = getattr(request.user, 'profile', None)
    name = (
        (profile.display_name if profile else '')
        or request.user.get_full_name()
        or request.user.username
    )
    return JsonResponse({
        'comment': {
            'name': name,
            'username': request.user.username,
            'initial': name[:1].upper(),
            'content': comment.content,
            'time': timezone.localtime(comment.created_at).strftime('%H:%M'),
        },
        'count': len(post.demo_comments)
        + ChannelComment.objects.filter(
            channel_id=channel_id,
            post_id=post_id,
        ).count(),
    }, status=201)


@require_http_methods(['POST'])
@_api_login_required
def channel_subscription_toggle(request, channel_id):
    if not Channel.objects.filter(pk=channel_id, is_active=True).exists():
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_channel')},
            status=404,
        )

    subscription = ChannelSubscription.objects.filter(
        user=request.user,
        channel_id=channel_id,
    ).first()
    if subscription:
        subscription.delete()
        subscribed = False
    else:
        ChannelSubscription.objects.create(
            user=request.user,
            channel_id=channel_id,
            last_read_at=timezone.now(),
        )
        subscribed = True
    return JsonResponse({'subscribed': subscribed})
