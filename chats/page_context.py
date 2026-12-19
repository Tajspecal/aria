from urllib.parse import urlencode

from django.http import Http404
from django.urls import reverse
from django.utils import timezone
from django.db.models import Count

from .models import (
    ChannelComment,
    ConversationMember,
    GroupMember,
    MessageRequest,
)
from .selectors import CHAT_FOLDERS, get_chat_page_data, get_unread_counts
from users.models import ChannelSubscription
from users.profile_data import ACTIVE_LANGUAGES


def _chat_params(request):
    folder = request.GET.get('folder', 'primary')
    if folder not in CHAT_FOLDERS:
        folder = 'primary'
    chat_filter = request.GET.get('filter', 'all')
    if chat_filter not in {'all', 'unread', 'online'}:
        chat_filter = 'all'
    search = request.GET.get('q', '').strip()[:80]
    params = {'tab': 'chats', 'folder': folder}
    if chat_filter != 'all':
        params['filter'] = chat_filter
    if search:
        params['q'] = search
    return folder, chat_filter, search, params


def _mark_chat_read(user, selected_chat):
    if not selected_chat:
        return

    read_at = timezone.now()
    if selected_chat.get('is_group'):
        GroupMember.objects.filter(
            group_id=selected_chat['group_id'],
            user=user,
            deleted_at__isnull=True,
        ).update(last_read_at=read_at)
    elif selected_chat.get('folder') == 'channels':
        ChannelSubscription.objects.filter(
            user=user,
            channel_id=selected_chat['id'],
        ).update(last_read_at=read_at)
    elif selected_chat.get('folder') == 'requests':
        if selected_chat.get('incoming'):
            MessageRequest.objects.filter(
                pk=selected_chat['request_id'],
                recipient=user,
                status=MessageRequest.Status.PENDING,
                recipient_read_at__isnull=True,
            ).update(recipient_read_at=read_at)
    elif selected_chat.get('conversation_id'):
        ConversationMember.objects.filter(
            conversation_id=selected_chat['conversation_id'],
            user=user,
            deleted_at__isnull=True,
        ).update(last_read_at=read_at)


def _decorate_selected_chat(request, user, ui, ui_language, selected_chat):
    chat_info_view = False
    comments_view = False
    selected_post = None
    channel_comments = []
    if not selected_chat:
        return chat_info_view, comments_view, selected_post, channel_comments

    if selected_chat.get('is_group') or selected_chat.get('folder') == 'channels':
        info_folder = 'primary' if selected_chat.get('is_group') else 'channels'
        detail_params = {
            'tab': 'chats',
            'folder': info_folder,
            'chat': selected_chat['id'],
        }
        selected_chat['detail_url'] = (
            f'{reverse("app")}?{urlencode(detail_params)}'
        )
        selected_chat['info_url'] = (
            f'{reverse("app")}?{urlencode({**detail_params, "info": "1"})}'
        )
        chat_info_view = (
            request.GET.get('info') == '1'
            and not request.GET.get('comments')
        )
        if selected_chat.get('is_group'):
            group_language = selected_chat['group_language']
            selected_chat['language_label'] = (
                ui['chat_group_language_general']
                if group_language == 'general'
                else next(
                    (
                        language['name'].get(
                            ui_language,
                            language['name']['ru'],
                        )
                        for language in ACTIVE_LANGUAGES
                        if language['iso'] == group_language
                    ),
                    group_language.upper(),
                )
            )
            for member in selected_chat['group_members']:
                if member['is_public'] and member['user_id'] != user.pk:
                    member_params = {
                        'tab': 'chats',
                        'profile': member['user_id'],
                    }
                    member['profile_url'] = (
                        f'{reverse("app")}?{urlencode(member_params)}'
                    )
        else:
            channel_comment_counts = {
                row['post_id']: row['comment_count']
                for row in ChannelComment.objects.filter(
                    channel_id=selected_chat['id'],
                    post_id__in=[
                        post['id'] for post in selected_chat['messages']
                    ],
                ).values(
                    'post_id',
                ).annotate(
                    comment_count=Count('pk'),
                )
            }
            selected_chat['messages'] = [
                {
                    **post,
                    'comment_count': (
                        post['comments']
                        + channel_comment_counts.get(post['id'], 0)
                    ),
                    'comments_url': (
                        f'{reverse("app")}?{urlencode({
                            **detail_params,
                            "comments": post["id"],
                        })}'
                    ),
                }
                for post in selected_chat['messages']
            ]
            selected_chat['description_text'] = selected_chat['description'].get(
                ui_language,
                selected_chat['description']['ru'],
            )
            selected_chat['language_label'] = next(
                (
                    language['name'].get(
                        ui_language,
                        language['name']['ru'],
                    )
                    for language in ACTIVE_LANGUAGES
                    if language['iso'] == selected_chat['language']
                ),
                selected_chat['language'].upper(),
            )
            selected_chat['can_comment'] = (
                selected_chat['is_subscribed']
                or selected_chat['can_publish']
            )
            requested_post_id = request.GET.get('comments')
            if requested_post_id:
                selected_post = next(
                    (
                        post for post in selected_chat['messages']
                        if post['id'] == requested_post_id
                    ),
                    None,
                )
                if selected_post is None:
                    raise Http404
                channel_comments = list(selected_post['demo_comments'])
                persisted_comments = ChannelComment.objects.filter(
                    channel_id=selected_chat['id'],
                    post_id=requested_post_id,
                ).select_related(
                    'user',
                    'user__profile',
                )
                for comment in persisted_comments:
                    comment_profile = getattr(comment.user, 'profile', None)
                    name = (
                        (comment_profile.display_name if comment_profile else '')
                        or comment.user.get_full_name()
                        or comment.user.username
                    )
                    channel_comments.append({
                        'name': name,
                        'username': comment.user.username,
                        'initial': name[:1].upper(),
                        'content': comment.content,
                        'time': timezone.localtime(
                            comment.created_at,
                        ).strftime('%H:%M'),
                        'gradient': 'linear-gradient(150deg, #10B981, #059669)',
                    })
                comments_view = True

    return chat_info_view, comments_view, selected_post, channel_comments


def _decorate_chat_collections(chat_data, chat_folder, chat_params, ui):
    for chat in chat_data['chats']:
        if chat.get('is_group'):
            group_member_label = (
                f"{chat['member_count']} "
                f"{ui['chat_group_member_suffix']}"
            )
            chat['status_text'] = group_member_label
            if not chat['last_message']:
                chat['last_message'] = group_member_label
        if chat.get('profile_user_id'):
            chat['profile_url'] = (
                f'{reverse("app")}?{urlencode({
                    "tab": "chats",
                    "profile": chat["profile_user_id"],
                })}'
            )
        detail_params = {**chat_params, 'chat': chat['id']}
        chat['detail_url'] = f'{reverse("app")}?{urlencode(detail_params)}'
        if chat.get('is_group') or chat.get('folder') == 'channels':
            info_params = {**detail_params, 'info': '1'}
            chat['info_url'] = f'{reverse("app")}?{urlencode(info_params)}'
    for person in chat_data['chat_people']:
        person_params = {
            'tab': 'chats',
            'folder': chat_folder,
            'profile': person['id'],
        }
        person['profile_url'] = f'{reverse("app")}?{urlencode(person_params)}'
    for note in chat_data['chat_notes']:
        note_params = {'tab': 'chats'}
        if note.get('profile_user_id'):
            note_params['profile'] = note['profile_user_id']
        else:
            note_params.update({
                'folder': note['folder'],
                'chat': note['chat_id'],
            })
        note['detail_url'] = f'{reverse("app")}?{urlencode(note_params)}'


def build_chat_page_context(request, profile, ui, active_tab):
    chat_folder, chat_filter, chat_search, chat_params = _chat_params(request)
    chat_clear_params = {**chat_params}
    chat_clear_params.pop('q', None)
    next_chat_filter = {
        'all': 'unread',
        'unread': 'online',
        'online': 'all',
    }[chat_filter]
    chat_filter_params = {**chat_params}
    if next_chat_filter == 'all':
        chat_filter_params.pop('filter', None)
    else:
        chat_filter_params['filter'] = next_chat_filter

    chat_data = (
        get_chat_page_data(
            request.user,
            profile.ui_language,
            chat_folder,
            chat_search,
            chat_filter,
            request.GET.get('chat', ''),
        )
        if active_tab == 'chats'
        else {
            'chats': [],
            'selected_chat': None,
            'chat_notes': [],
            'my_note': '',
            'my_note_expires_at': '',
            'chat_people': [],
        }
    )
    unread_counts = get_unread_counts(request.user)
    selected_chat = chat_data['selected_chat']
    if selected_chat and selected_chat['folder'] == 'requests':
        selected_chat['status_text'] = (
            ui['chat_request_accept_first']
            if selected_chat['incoming']
            else ui['chat_request_waiting']
        )
    if selected_chat and selected_chat.get('is_group'):
        selected_chat['status_text'] = (
            f"{selected_chat['member_count']} "
            f"{ui['chat_group_member_suffix']}"
        )
    if selected_chat and selected_chat.get('profile_user_id'):
        selected_profile_params = {
            'tab': 'chats',
            'profile': selected_chat['profile_user_id'],
        }
        selected_chat['profile_url'] = (
            f'{reverse("app")}?{urlencode(selected_profile_params)}'
        )

    _mark_chat_read(request.user, selected_chat)
    chat_info_view, comments_view, selected_post, channel_comments = (
        _decorate_selected_chat(
            request,
            request.user,
            ui,
            profile.ui_language,
            selected_chat,
        )
    )
    _decorate_chat_collections(chat_data, chat_folder, chat_params, ui)
    chat_folders = [
        {
            'key': folder,
            'label': ui[f'chat_folder_{folder}'],
            'url': f'{reverse("app")}?{urlencode({**chat_params, "folder": folder})}',
            'unread_count': unread_counts[folder],
        }
        for folder in CHAT_FOLDERS
    ]

    return {
        'chat_folder': chat_folder,
        'chat_filter': chat_filter,
        'chat_search': chat_search,
        'chat_base_url': f'{reverse("app")}?{urlencode(chat_params)}',
        'chat_clear_url': f'{reverse("app")}?{urlencode(chat_clear_params)}',
        'chat_back_url': f'{reverse("app")}?{urlencode(chat_params)}',
        'chat_filter_url': f'{reverse("app")}?{urlencode(chat_filter_params)}',
        'chat_filter_label': ui[
            'chat_filter' if chat_filter == 'all'
            else f'chat_filter_{chat_filter}'
        ],
        'chat_folders': chat_folders,
        'unread_counts': unread_counts,
        'chat_info_view': chat_info_view,
        'comments_view': comments_view,
        'selected_post': selected_post,
        'channel_comments': channel_comments,
        **chat_data,
    }
