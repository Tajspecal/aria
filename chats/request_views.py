from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.http import require_GET, require_http_methods

from users.models import Profile, ProfileBlock, ProfileFollow

from .api_common import MAX_MESSAGE_LENGTH, _api_login_required, _json_body, _text
from .models import (
    ChatMessage,
    ConversationMember,
    DirectConversation,
    MessageRequest,
)


@require_GET
@_api_login_required
def search_users(request):
    query = request.GET.get('q', '').strip()[:80]
    scope = request.GET.get('scope', 'all')
    if scope not in ('all', 'mutual'):
        scope = 'all'
    if scope == 'all' and len(query) < 2:
        return JsonResponse({'results': []})

    profiles = Profile.objects.filter(
        public_profile=True,
    ).exclude(
        user=request.user,
    )
    if scope == 'mutual':
        following_ids = set(
            ProfileFollow.objects.filter(
                follower=request.user,
            ).values_list('followed_id', flat=True),
        )
        follower_ids = set(
            ProfileFollow.objects.filter(
                followed=request.user,
            ).values_list('follower_id', flat=True),
        )
        mutual_ids = following_ids & follower_ids
        profiles = profiles.filter(user_id__in=mutual_ids)
        if query:
            profiles = profiles.filter(
                Q(display_name__icontains=query)
                | Q(user__username__icontains=query),
            )
    elif query:
        profiles = profiles.filter(
            Q(display_name__icontains=query)
            | Q(user__username__icontains=query),
        )

    profiles = profiles.select_related(
        'user',
    ).order_by(
        'display_name',
        'user__username',
    )

    return JsonResponse({
        'results': [
            {
                'id': profile.user_id,
                'username': profile.user.username,
                'display_name': profile.display_name or profile.user.username,
            }
            for profile in profiles
        ],
    })


@require_http_methods(['POST'])
@_api_login_required
def create_message_request(request):
    body = _json_body(request)
    if body is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )

    try:
        recipient_id = int(body.get('recipient_id'))
    except (TypeError, ValueError):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_user')},
            status=400,
        )

    recipient = get_user_model().objects.filter(pk=recipient_id).first()
    if recipient is None or not Profile.objects.filter(
        user=recipient,
        public_profile=True,
    ).exists():
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_user')},
            status=404,
        )
    if recipient.pk == request.user.pk:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_self')},
            status=400,
        )
    if ProfileBlock.objects.filter(
        Q(blocker=request.user, blocked=recipient)
        | Q(blocker=recipient, blocked=request.user),
    ).exists():
        return JsonResponse(
            {'error': _text(request.user, 'chat_error_blocked')},
            status=403,
        )

    opening_message = body.get('opening_message', '')
    if not isinstance(opening_message, str):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )
    opening_message = opening_message.strip()
    if len(opening_message) > MAX_MESSAGE_LENGTH:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_long')},
            status=400,
        )

    first_user, second_user = sorted(
        (request.user, recipient),
        key=lambda user: user.pk,
    )
    conversation = DirectConversation.objects.filter(
        first_user=first_user,
        second_user=second_user,
    ).first()
    if conversation:
        if MessageRequest.objects.filter(
            conversation=conversation,
            status=MessageRequest.Status.DECLINED,
        ).exists():
            return JsonResponse(
                {'error': _text(request.user, 'chat_api_error_request')},
                status=409,
            )
        ConversationMember.objects.filter(
            conversation=conversation,
            user=request.user,
        ).update(deleted_at=None)
        return JsonResponse({
            'status': 'conversation_exists',
            'conversation_id': str(conversation.pk),
        })

    incoming = MessageRequest.objects.filter(
        sender=recipient,
        recipient=request.user,
        status=MessageRequest.Status.PENDING,
    ).first()
    if incoming:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_incoming')},
            status=409,
        )

    existing = MessageRequest.objects.filter(
        sender=request.user,
        recipient=recipient,
        status=MessageRequest.Status.PENDING,
    ).first()
    if existing:
        if existing.conversation_id:
            ConversationMember.objects.filter(
                conversation_id=existing.conversation_id,
                user=request.user,
            ).update(deleted_at=None)
            return JsonResponse({
                'status': 'conversation_exists',
                'conversation_id': str(existing.conversation_id),
            })
        return JsonResponse({
            'status': 'pending',
            'request_id': existing.pk,
        })

    try:
        with transaction.atomic():
            conversation, _ = DirectConversation.objects.get_or_create(
                first_user=first_user,
                second_user=second_user,
            )
            now = timezone.now()
            for participant in (first_user, second_user):
                ConversationMember.objects.get_or_create(
                    conversation=conversation,
                    user=participant,
                    defaults={'last_read_at': now, 'deleted_at': None},
                )
                ConversationMember.objects.filter(
                    conversation=conversation,
                    user=participant,
                ).update(deleted_at=None)
            message_request = MessageRequest.objects.create(
                sender=request.user,
                recipient=recipient,
                opening_message=opening_message,
                conversation=conversation,
            )
    except IntegrityError:
        message_request = MessageRequest.objects.filter(
            sender=request.user,
            recipient=recipient,
            status=MessageRequest.Status.PENDING,
        ).first()
        if message_request is None:
            raise

    return JsonResponse({
        'status': 'conversation_exists',
        'conversation_id': str(message_request.conversation_id),
    }, status=201)


@require_http_methods(['POST'])
@_api_login_required
def request_action(request, request_id):
    body = _json_body(request)
    if body is None:
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )
    action = body.get('action')
    if action not in ('accept', 'decline'):
        return JsonResponse(
            {'error': _text(request.user, 'chat_api_error_invalid')},
            status=400,
        )

    with transaction.atomic():
        message_request = MessageRequest.objects.select_for_update().filter(
            pk=request_id,
            recipient=request.user,
            status=MessageRequest.Status.PENDING,
        ).first()
        if message_request is None:
            return JsonResponse(
                {'error': _text(request.user, 'chat_api_error_request')},
                status=404,
            )

        if action == 'decline':
            message_request.status = MessageRequest.Status.DECLINED
            message_request.save(update_fields=['status', 'updated_at'])
            if message_request.conversation_id:
                ConversationMember.objects.filter(
                    conversation_id=message_request.conversation_id,
                    deleted_at__isnull=True,
                ).update(deleted_at=timezone.now())
            return JsonResponse({'status': 'declined'})

        if ProfileBlock.objects.filter(
            Q(blocker=message_request.sender, blocked=message_request.recipient)
            | Q(blocker=message_request.recipient, blocked=message_request.sender),
        ).exists():
            return JsonResponse(
                {'error': _text(request.user, 'chat_error_blocked')},
                status=404,
            )

        first_user, second_user = sorted(
            (message_request.sender, message_request.recipient),
            key=lambda user: user.pk,
        )
        conversation, _ = DirectConversation.objects.get_or_create(
            first_user=first_user,
            second_user=second_user,
        )
        now = timezone.now()
        for participant in (first_user, second_user):
            ConversationMember.objects.get_or_create(
                conversation=conversation,
                user=participant,
                defaults={'last_read_at': now, 'deleted_at': None},
            )
            ConversationMember.objects.filter(
                conversation=conversation,
                user=participant,
            ).update(deleted_at=None)

        opening = message_request.opening_message.strip()
        if opening:
            ChatMessage.objects.create(
                conversation=conversation,
                sender=message_request.sender,
                content=opening,
            )

        message_request.status = MessageRequest.Status.ACCEPTED
        message_request.conversation = conversation
        message_request.save(
            update_fields=['status', 'conversation', 'updated_at'],
        )

    return JsonResponse({
        'status': 'accepted',
        'conversation_id': str(conversation.pk),
    })
