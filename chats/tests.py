import json
import uuid
from datetime import datetime, timedelta

from asgiref.sync import async_to_sync, sync_to_async
from channels.routing import URLRouter
from channels.testing import WebsocketCommunicator
from django.contrib.auth.models import User
from django.db import connection
from django.test import Client, TestCase, TransactionTestCase
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from django.utils import timezone

from config.asgi import application
from users.models import (
    ChannelSubscription,
    Profile,
    ProfileBlock,
    ProfileFollow,
    ProfileNote,
)

from .models import (
    Channel,
    ChannelComment,
    ChannelPost,
    ChatMessage,
    ConversationMember,
    DirectConversation,
    GroupChatMessage,
    GroupConversation,
    GroupMember,
    MessageRequest,
)
from .routing import websocket_urlpatterns
from .selectors import get_chat_page_data, get_unread_counts


class ChatApiTests(TestCase):
    def setUp(self):
        self.sender = User.objects.create_user(username='sender', password='simple')
        self.recipient = User.objects.create_user(
            username='recipient',
            password='simple',
        )
        self.outsider = User.objects.create_user(
            username='outsider',
            password='simple',
        )
        Profile.objects.update_or_create(
            user=self.sender,
            defaults={'display_name': 'Sender'},
        )
        Profile.objects.update_or_create(
            user=self.recipient,
            defaults={'display_name': 'Recipient'},
        )
        Profile.objects.update_or_create(
            user=self.outsider,
            defaults={'display_name': 'Outsider'},
        )
        self.client.force_login(self.sender)

    def post_json(self, url, payload):
        return self.client.post(
            url,
            data=json.dumps(payload),
            content_type='application/json',
        )

    def create_conversation(self):
        first_user, second_user = sorted(
            (self.sender, self.recipient),
            key=lambda user: user.pk,
        )
        conversation = DirectConversation.objects.create(
            first_user=first_user,
            second_user=second_user,
        )
        ConversationMember.objects.create(
            conversation=conversation,
            user=self.sender,
        )
        ConversationMember.objects.create(
            conversation=conversation,
            user=self.recipient,
        )
        return conversation

    def test_primary_chat_list_uses_bounded_queries_for_many_chats(self):
        now = timezone.now()
        for index in range(3):
            peer = User.objects.create_user(username=f'peer-{index}')
            first_user, second_user = sorted(
                (self.sender, peer),
                key=lambda user: user.pk,
            )
            conversation = DirectConversation.objects.create(
                first_user=first_user,
                second_user=second_user,
            )
            ConversationMember.objects.create(
                conversation=conversation,
                user=self.sender,
            )
            ConversationMember.objects.create(
                conversation=conversation,
                user=peer,
            )
            ChatMessage.objects.create(
                conversation=conversation,
                sender=peer,
                content=f'Direct message {index}',
            )

            group = GroupConversation.objects.create(
                creator=self.sender,
                name=f'Group {index}',
            )
            GroupMember.objects.create(
                group=group,
                user=self.sender,
                last_read_at=now - timedelta(hours=1),
            )
            GroupMember.objects.create(group=group, user=peer)
            GroupChatMessage.objects.create(
                group=group,
                sender=peer,
                content=f'Group message {index}',
            )

        with CaptureQueriesContext(connection) as queries:
            data = get_chat_page_data(
                self.sender,
                'ru',
                'primary',
                'all',
                '',
            )

        self.assertLessEqual(len(queries), 15)
        direct_chats = [
            chat for chat in data['chats'] if not chat.get('is_group')
        ]
        group_chats = [
            chat for chat in data['chats'] if chat.get('is_group')
        ]
        self.assertEqual(len(direct_chats), 3)
        self.assertEqual(len(group_chats), 3)
        self.assertTrue(all(chat['unread'] == 1 for chat in direct_chats))
        self.assertTrue(all(chat['unread'] == 1 for chat in group_chats))
        self.assertTrue(all(chat['member_count'] == 2 for chat in group_chats))

    def test_request_search_hides_private_users_and_rejects_self(self):
        Profile.objects.filter(user=self.recipient).update(public_profile=False)

        search = self.client.get(reverse('chats:search-users'), {'q': 'recip'})
        self.assertEqual(search.json()['results'], [])

        response = self.post_json(
            reverse('chats:create-request'),
            {'recipient_id': self.recipient.pk},
        )
        self.assertEqual(response.status_code, 404)

        response = self.post_json(
            reverse('chats:create-request'),
            {'recipient_id': self.sender.pk},
        )
        self.assertEqual(response.status_code, 400)

    def test_user_search_returns_every_matching_public_profile(self):
        for index in range(17):
            User.objects.create_user(username=f'match_user_{index}')

        response = self.client.get(
            reverse('chats:search-users'),
            {'q': 'match_user'},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()['results']), 17)

    def test_note_is_shown_until_24_hour_expiration(self):
        response = self.post_json(
            reverse('chats:publish-note'),
            {'text': 'Салом!'},
        )

        self.assertEqual(response.status_code, 201)
        expires_at = datetime.fromisoformat(response.json()['expires_at'])
        self.assertAlmostEqual(
            (expires_at - timezone.now()).total_seconds(),
            24 * 60 * 60,
            delta=5,
        )
        note = ProfileNote.objects.get(user=self.sender)
        self.assertEqual(note.text, 'Салом!')
        self.assertContains(
            self.client.get(reverse('app'), {'tab': 'chats'}),
            'Салом!',
        )

        ProfileNote.objects.filter(pk=note.pk).update(
            expires_at=timezone.now() - timedelta(seconds=1),
        )
        expired_response = self.client.get(
            reverse('app'),
            {'tab': 'chats'},
        )
        self.assertNotContains(expired_response, 'Салом!')
        self.assertContains(expired_response, 'class="note-bubble muted"')

    def test_note_text_is_required_and_limited_to_60_characters(self):
        url = reverse('chats:publish-note')

        self.assertEqual(self.post_json(url, {'text': '  '}).status_code, 400)
        self.assertEqual(
            self.post_json(url, {'text': 'x' * 61}).status_code,
            400,
        )
        self.assertFalse(ProfileNote.objects.exists())

    def test_channel_comments_are_saved_for_the_selected_post(self):
        url = reverse(
            'chats:create-channel-comment',
            args=['ch_sgh', 'sgh-2'],
        )
        not_subscribed = self.post_json(
            url,
            {'content': 'This is useful.'},
        )
        self.assertEqual(not_subscribed.status_code, 403)

        ChannelSubscription.objects.create(
            user=self.sender,
            channel_id='ch_sgh',
        )
        response = self.post_json(
            url,
            {'content': 'This is useful.'},
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()['comment']['name'], 'Sender')
        self.assertEqual(response.json()['count'], 2)
        self.assertTrue(
            ChannelComment.objects.filter(
                channel_id='ch_sgh',
                post_id='sgh-2',
                user=self.sender,
                content='This is useful.',
            ).exists(),
        )

        too_long = self.post_json(
            reverse(
                'chats:create-channel-comment',
                args=['ch_sgh', 'sgh-2'],
            ),
            {'content': 'x' * 1001},
        )
        self.assertEqual(too_long.status_code, 400)

        invalid_post = self.post_json(
            reverse(
                'chats:create-channel-comment',
                args=['ch_sgh', 'unknown'],
            ),
            {'content': 'no'},
        )
        self.assertEqual(invalid_post.status_code, 404)

        channel = Channel.objects.get(pk='ch_sgh')
        channel.administrator = self.outsider
        channel.save(update_fields=('administrator',))
        self.client.force_login(self.outsider)
        admin_comment = self.post_json(
            url,
            {'content': 'Admin comment'},
        )
        self.assertEqual(admin_comment.status_code, 201)
        self.assertEqual(admin_comment.json()['count'], 3)
        self.assertTrue(
            ChannelComment.objects.filter(
                channel_id='ch_sgh',
                post_id='sgh-2',
                user=self.outsider,
                content='Admin comment',
            ).exists(),
        )

    def test_unread_counts_include_new_messages_and_channel_posts_until_read(self):
        conversation = self.create_conversation()
        old_read_time = timezone.now() - timedelta(days=1)
        ConversationMember.objects.filter(
            conversation=conversation,
            user=self.sender,
        ).update(last_read_at=old_read_time)
        ChatMessage.objects.create(
            conversation=conversation,
            sender=self.recipient,
            content='Unread direct message',
        )

        ChannelSubscription.objects.create(
            user=self.sender,
            channel_id='ch_sgh',
            last_read_at=timezone.now(),
        )
        ChannelPost.objects.create(
            channel_id='ch_sgh',
            sender='Admin',
            text='Unread channel post',
        )

        second_channel = Channel.objects.create(
            name='Second channel',
            handle='second-channel',
            language='sgh',
        )
        ChannelSubscription.objects.create(
            user=self.sender,
            channel_id=second_channel.pk,
        )
        ChannelPost.objects.create(
            channel=second_channel,
            sender='Admin',
            text='Another unread channel post',
        )

        with self.assertNumQueries(6):
            counts = get_unread_counts(self.sender)
        self.assertEqual(counts['channels'], 2)

        url = reverse('chats:unread-counts')
        counts = self.client.get(url).json()
        self.assertEqual(counts['primary'], 1)
        self.assertEqual(counts['channels'], 2)
        self.assertEqual(counts['total'], 3)

        self.client.get(
            reverse('app'),
            {'tab': 'chats', 'folder': 'channels', 'chat': 'ch_sgh'},
        )
        self.client.get(
            reverse('chats:messages', args=[conversation.pk]),
        )
        counts = self.client.get(url).json()
        self.assertEqual(counts['primary'], 0)
        self.assertEqual(counts['channels'], 1)
        self.assertEqual(counts['total'], 1)

    def test_opening_incoming_request_clears_its_unread_badge(self):
        message_request = MessageRequest.objects.create(
            sender=self.recipient,
            recipient=self.sender,
            opening_message='Unread request',
        )
        url = reverse('chats:unread-counts')
        counts = self.client.get(url).json()
        self.assertEqual(counts['primary'], 1)
        self.assertEqual(counts['requests'], 0)

        page = self.client.get(
            reverse('app'),
            {
                'tab': 'chats',
                'folder': 'primary',
                'chat': f'req_{message_request.pk}',
            },
        )

        self.assertEqual(page.status_code, 200)
        self.assertContains(page, 'Принять')
        self.assertContains(page, 'Отклонить')
        self.assertNotContains(page, '>Запросы<')
        message_request.refresh_from_db()
        self.assertIsNotNone(message_request.recipient_read_at)
        self.assertEqual(self.client.get(url).json()['primary'], 0)

    def test_only_channel_administrator_can_publish_posts(self):
        channel = Channel.objects.get(pk='ch_sgh')
        channel.administrator = self.sender
        channel.save(update_fields=('administrator',))
        url = reverse('chats:create-channel-post', args=[channel.pk])

        published = self.post_json(url, {'content': 'New lesson post'})
        self.assertEqual(published.status_code, 201)
        self.assertEqual(published.json()['status'], 'published')
        self.assertTrue(
            ChannelPost.objects.filter(
                channel=channel,
                sender='Sender',
                text='New lesson post',
            ).exists(),
        )

        self.client.force_login(self.outsider)
        denied = self.post_json(url, {'content': 'Unauthorized post'})
        self.assertEqual(denied.status_code, 403)
        self.assertFalse(
            ChannelPost.objects.filter(text='Unauthorized post').exists(),
        )

    def test_message_request_is_persisted_and_duplicates_are_idempotent(self):
        response = self.post_json(
            reverse('chats:create-request'),
            {
                'recipient_id': self.recipient.pk,
                'opening_message': 'Hello!',
            },
        )
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()['status'], 'conversation_exists')
        conversation_id = response.json()['conversation_id']
        message_request = MessageRequest.objects.get(
            conversation_id=conversation_id,
        )
        request_id = message_request.pk
        self.assertEqual(
            message_request.opening_message,
            'Hello!',
        )
        self.assertTrue(DirectConversation.objects.filter(pk=conversation_id).exists())
        ChatMessage.objects.create(
            conversation_id=conversation_id,
            sender=self.sender,
            content='First pre-accept message',
        )

        response = self.post_json(
            reverse('chats:create-request'),
            {'recipient_id': self.recipient.pk},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['conversation_id'], conversation_id)
        self.assertEqual(MessageRequest.objects.count(), 1)

    def test_pending_request_allows_three_sender_messages_and_receiver_must_accept(self):
        response = self.post_json(
            reverse('chats:create-request'),
            {'recipient_id': self.recipient.pk},
        )
        conversation_id = response.json()['conversation_id']
        messages_url = reverse('chats:messages', args=[conversation_id])

        for index in range(1, 4):
            response = self.post_json(
                messages_url,
                {'content': f'Message {index}'},
            )
            self.assertEqual(response.status_code, 201)

        response = self.post_json(
            messages_url,
            {'content': 'Fourth message'},
        )
        self.assertEqual(response.status_code, 403)
        request_id = MessageRequest.objects.get(
            sender=self.sender,
            recipient=self.recipient,
        ).pk
        sender_detail = self.client.get(
            reverse('app'),
            {
                'tab': 'chats',
                'folder': 'primary',
                'chat': f'req_{request_id}',
            },
        )
        for index in range(1, 4):
            self.assertContains(sender_detail, f'Message {index}')

        sender_page = self.client.get(reverse('app'), {'tab': 'chats'})
        self.assertContains(sender_page, 'Recipient')
        self.assertNotContains(sender_page, '>Запросы<')
        self.assertContains(sender_page, 'Ожидает ответа')

        self.client.force_login(self.recipient)
        response = self.post_json(
            messages_url,
            {'content': 'Reply before accept'},
        )
        self.assertEqual(response.status_code, 403)

        self.client.force_login(self.recipient)
        page = self.client.get(reverse('app'), {'tab': 'chats'})
        self.assertContains(page, 'Sender')
        self.assertContains(page, 'Ответить')
        self.assertNotContains(page, '>Запросы<')
        self.assertContains(page, f'chat=req_{request_id}')
        detail = self.client.get(
            reverse('app'),
            {
                'tab': 'chats',
                'folder': 'primary',
                'chat': f'req_{request_id}',
            },
        )
        for index in range(1, 4):
            self.assertContains(detail, f'Message {index}')
        self.assertContains(detail, 'Принять')
        self.assertContains(detail, 'Отклонить')

    def test_chat_message_client_id_makes_direct_and_group_retries_idempotent(self):
        conversation = self.create_conversation()
        client_message_id = str(uuid.uuid4())
        direct_url = reverse('chats:messages', args=[conversation.pk])
        payload = {
            'content': 'One message only',
            'client_message_id': client_message_id,
        }

        first_response = self.post_json(direct_url, payload)
        retry_response = self.post_json(direct_url, payload)

        self.assertEqual(first_response.status_code, 201)
        self.assertEqual(retry_response.status_code, 200)
        self.assertEqual(
            retry_response.json()['id'],
            first_response.json()['id'],
        )
        self.assertEqual(
            ChatMessage.objects.filter(conversation=conversation).count(),
            1,
        )
        self.assertEqual(
            retry_response.json()['client_message_id'],
            client_message_id,
        )

        group = GroupConversation.objects.create(
            creator=self.sender,
            name='Idempotent group',
        )
        GroupMember.objects.create(group=group, user=self.sender)
        GroupMember.objects.create(group=group, user=self.recipient)
        group_url = reverse('chats:group-messages', args=[group.pk])
        group_payload = {
            'content': 'One group message only',
            'client_message_id': str(uuid.uuid4()),
        }

        first_group_response = self.post_json(group_url, group_payload)
        group_retry_response = self.post_json(group_url, group_payload)

        self.assertEqual(first_group_response.status_code, 201)
        self.assertEqual(group_retry_response.status_code, 200)
        self.assertEqual(
            group_retry_response.json()['id'],
            first_group_response.json()['id'],
        )
        self.assertEqual(
            GroupChatMessage.objects.filter(group=group).count(),
            1,
        )

    def test_incoming_request_can_be_accepted_and_starts_direct_chat(self):
        message_request = MessageRequest.objects.create(
            sender=self.recipient,
            recipient=self.sender,
            opening_message='Can we practice?',
        )

        response = self.post_json(
            reverse('chats:request-action', args=[message_request.pk]),
            {'action': 'accept'},
        )

        self.assertEqual(response.status_code, 200)
        conversation = DirectConversation.objects.get(
            pk=response.json()['conversation_id'],
        )
        self.assertEqual(conversation.members.count(), 2)
        message = ChatMessage.objects.get(conversation=conversation)
        self.assertEqual(message.sender, self.recipient)
        self.assertEqual(message.content, 'Can we practice?')
        message_request.refresh_from_db()
        self.assertEqual(message_request.status, MessageRequest.Status.ACCEPTED)

    def test_declined_request_cannot_be_accepted_later(self):
        message_request = MessageRequest.objects.create(
            sender=self.recipient,
            recipient=self.sender,
            opening_message='Hi',
        )
        url = reverse('chats:request-action', args=[message_request.pk])

        response = self.post_json(url, {'action': 'decline'})
        self.assertEqual(response.json()['status'], 'declined')
        response = self.post_json(url, {'action': 'accept'})
        self.assertEqual(response.status_code, 404)
        self.assertFalse(DirectConversation.objects.exists())

    def test_declined_request_disappears_from_primary_and_cannot_reopen(self):
        created = self.post_json(
            reverse('chats:create-request'),
            {'recipient_id': self.recipient.pk, 'opening_message': 'Hello'},
        )
        conversation_id = created.json()['conversation_id']
        message_request = MessageRequest.objects.get(
            conversation_id=conversation_id,
        )

        self.client.force_login(self.recipient)
        declined = self.post_json(
            reverse('chats:request-action', args=[message_request.pk]),
            {'action': 'decline'},
        )
        self.assertEqual(declined.json()['status'], 'declined')
        self.assertFalse(
            ConversationMember.objects.filter(
                conversation_id=conversation_id,
                deleted_at__isnull=True,
            ).exists(),
        )

        self.client.force_login(self.sender)
        self.assertEqual(
            self.post_json(
                reverse('chats:create-request'),
                {'recipient_id': self.recipient.pk},
            ).status_code,
            409,
        )
        chat_data = get_chat_page_data(
            self.sender,
            'ru',
            'primary',
            'all',
            '',
        )
        self.assertFalse(any(
            chat.get('conversation_id') == conversation_id
            for chat in chat_data['chats']
        ))

        self.client.force_login(self.recipient)
        self.assertEqual(
            self.client.get(
                reverse('chats:messages', args=[conversation_id]),
            ).status_code,
            404,
        )

    def test_messages_are_limited_to_participants_and_validated(self):
        conversation = self.create_conversation()
        url = reverse('chats:messages', args=[conversation.pk])

        response = self.post_json(url, {'content': '   '})
        self.assertEqual(response.status_code, 400)
        response = self.post_json(url, {'content': 'x' * 2001})
        self.assertEqual(response.status_code, 400)

        response = self.post_json(url, {'content': 'Persisted message'})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()['content'], 'Persisted message')

        self.client.force_login(self.outsider)
        response = self.client.get(url)
        self.assertEqual(response.status_code, 404)
        self.assertIn('error', response.json())
        response = self.post_json(
            reverse('chats:request-action', args=[1]),
            {'action': 'accept'},
        )
        self.assertEqual(response.status_code, 404)
        self.assertIn('error', response.json())

        self.client.force_login(self.recipient)
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [message['content'] for message in response.json()['messages']],
            ['Persisted message'],
        )

    def test_direct_message_edit_requires_author_and_valid_content(self):
        conversation = self.create_conversation()
        message = ChatMessage.objects.create(
            conversation=conversation,
            sender=self.sender,
            content='Original text',
        )
        url = reverse(
            'chats:edit-message',
            args=[conversation.pk, message.pk],
        )
        original_updated_at = message.updated_at

        self.client.force_login(self.recipient)
        self.assertEqual(
            self.client.patch(
                url,
                data=json.dumps({'content': 'Not mine'}),
                content_type='application/json',
            ).status_code,
            403,
        )

        self.client.force_login(self.sender)
        for invalid_content in ('   ', 'x' * 2001):
            response = self.client.patch(
                url,
                data=json.dumps({'content': invalid_content}),
                content_type='application/json',
            )
            self.assertEqual(response.status_code, 400)

        response = self.client.patch(
            url,
            data=json.dumps({'content': '  Updated text  '}),
            content_type='application/json',
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['content'], 'Updated text')
        self.assertTrue(response.json()['is_edited'])
        message.refresh_from_db()
        self.assertEqual(message.content, 'Updated text')
        self.assertTrue(message.is_edited)
        self.assertGreaterEqual(message.updated_at, original_updated_at)

        fetched = self.client.get(
            reverse('chats:messages', args=[conversation.pk]),
        ).json()['messages'][0]
        self.assertTrue(fetched['is_edited'])
        self.assertIn('updated_at', fetched)

    def test_selected_direct_messages_can_only_be_deleted_by_their_author(self):
        conversation = self.create_conversation()
        own_message = ChatMessage.objects.create(
            conversation=conversation,
            sender=self.sender,
            content='Remove this',
        )
        another_own_message = ChatMessage.objects.create(
            conversation=conversation,
            sender=self.sender,
            content='Remove this too',
        )
        peer_message = ChatMessage.objects.create(
            conversation=conversation,
            sender=self.recipient,
            content='Keep this',
        )
        url = reverse('chats:delete-messages', args=[conversation.pk])

        self.client.force_login(self.recipient)
        forbidden = self.post_json(url, {'message_ids': [own_message.pk]})
        self.assertEqual(forbidden.status_code, 403)
        self.assertTrue(ChatMessage.objects.filter(pk=own_message.pk).exists())

        self.client.force_login(self.sender)
        mixed = self.post_json(
            url,
            {'message_ids': [own_message.pk, peer_message.pk]},
        )
        self.assertEqual(mixed.status_code, 403)
        self.assertTrue(ChatMessage.objects.filter(pk=own_message.pk).exists())

        response = self.post_json(
            url,
            {'message_ids': [own_message.pk, another_own_message.pk]},
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['deleted'], 2)
        self.assertFalse(ChatMessage.objects.filter(pk=own_message.pk).exists())
        self.assertFalse(
            ChatMessage.objects.filter(pk=another_own_message.pk).exists(),
        )
        self.assertTrue(ChatMessage.objects.filter(pk=peer_message.pk).exists())

        self.client.force_login(self.outsider)
        self.assertEqual(
            self.post_json(url, {'message_ids': [peer_message.pk]}).status_code,
            404,
        )

    def test_direct_message_history_loads_ten_newest_then_pages_older(self):
        conversation = self.create_conversation()
        messages = [
            ChatMessage.objects.create(
                conversation=conversation,
                sender=self.sender,
                content=f'Direct message {index}',
            )
            for index in range(15)
        ]
        url = reverse('chats:messages', args=[conversation.pk])

        recent = self.client.get(url).json()
        self.assertEqual(
            [message['content'] for message in recent['messages']],
            [f'Direct message {index}' for index in range(5, 15)],
        )
        self.assertTrue(recent['has_more'])
        self.assertEqual(recent['next_before'], messages[5].pk)

        older = self.client.get(
            url,
            {'before': recent['next_before']},
        ).json()
        self.assertEqual(
            [message['content'] for message in older['messages']],
            [f'Direct message {index}' for index in range(5)],
        )
        self.assertFalse(older['has_more'])
        self.assertIsNone(older['next_before'])
        self.assertEqual(self.client.get(url, {'before': 'invalid'}).status_code, 400)
        first_user, second_user = sorted(
            (self.outsider, self.recipient),
            key=lambda user: user.pk,
        )
        other_conversation = DirectConversation.objects.create(
            first_user=first_user,
            second_user=second_user,
        )
        foreign_message = ChatMessage.objects.create(
            conversation=other_conversation,
            sender=self.outsider,
            content='Not part of this conversation',
        )
        self.assertEqual(
            self.client.get(url, {'before': foreign_message.pk}).status_code,
            400,
        )

    def test_chat_detail_html_renders_only_ten_recent_messages(self):
        conversation = self.create_conversation()
        for index in range(15):
            ChatMessage.objects.create(
                conversation=conversation,
                sender=self.sender,
                content=f'Visible message {index}',
            )

        response = self.client.get(
            reverse('app'),
            {
                'tab': 'chats',
                'folder': 'primary',
                'chat': str(conversation.pk),
            },
        )

        self.assertContains(response, 'data-has-older-messages="true"')
        self.assertContains(response, 'data-message-selection-toolbar')
        self.assertContains(response, 'data-message-copy')
        self.assertContains(response, 'data-message-delete')
        self.assertContains(
            response,
            'data-delete-confirm="Удалить выбранные сообщения у всех участников?"',
        )
        self.assertContains(response, 'data-chat-edit-preview')
        self.assertNotContains(response, 'Visible message 4')
        for index in range(5, 15):
            self.assertContains(response, f'Visible message {index}')

    def test_chat_page_exposes_ten_recent_conversations_for_offline_prefetch(self):
        now = timezone.now()
        conversation_ids = []
        for index in range(12):
            peer = User.objects.create_user(username=f'offline-peer-{index}')
            first_user, second_user = sorted(
                (self.sender, peer),
                key=lambda user: user.pk,
            )
            conversation = DirectConversation.objects.create(
                first_user=first_user,
                second_user=second_user,
            )
            ConversationMember.objects.create(
                conversation=conversation,
                user=self.sender,
            )
            ConversationMember.objects.create(
                conversation=conversation,
                user=peer,
            )
            message = ChatMessage.objects.create(
                conversation=conversation,
                sender=peer,
                content=f'Recent message {index}',
            )
            ChatMessage.objects.filter(pk=message.pk).update(
                created_at=now + timedelta(seconds=index),
            )
            conversation_ids.append(str(conversation.pk))

        response = self.client.get(reverse('app'), {'tab': 'chats'})
        prefetched = response.context['offline_chat_prefetch']

        self.assertEqual(len(prefetched), 10)
        self.assertIn(conversation_ids[-1], prefetched[0])
        self.assertNotIn(conversation_ids[0], ''.join(prefetched))
        self.assertContains(response, 'id="offline-chat-prefetch"')

    def test_offline_chat_prefetch_does_not_mark_a_conversation_read(self):
        conversation = self.create_conversation()
        last_read_at = timezone.now() - timedelta(days=1)
        ConversationMember.objects.filter(
            conversation=conversation,
            user=self.sender,
        ).update(last_read_at=last_read_at)

        self.client.get(
            reverse('app'),
            {
                'tab': 'chats',
                'folder': 'primary',
                'chat': str(conversation.pk),
            },
            HTTP_X_ARIA_OFFLINE_PREFETCH='1',
        )

        membership = ConversationMember.objects.get(
            conversation=conversation,
            user=self.sender,
        )
        self.assertEqual(membership.last_read_at, last_read_at)

    def test_channel_detail_offline_prefetch_has_latest_ten_posts(self):
        channel = Channel.objects.get(pk='ch_sgh')
        base_time = timezone.now()
        for index in range(15):
            ChannelPost.objects.create(
                channel=channel,
                post_id=f'offline-{index}',
                sender='Admin',
                text=f'Offline channel post {index}',
                published_at=base_time + timedelta(seconds=index),
            )
        last_read_at = base_time - timedelta(days=1)
        subscription = ChannelSubscription.objects.create(
            user=self.sender,
            channel_id=channel.pk,
            last_read_at=last_read_at,
        )

        channel_list = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'folder': 'channels'},
        )
        prefetched = channel_list.context['offline_chat_prefetch']
        self.assertIn('chat=ch_sgh', ''.join(prefetched))

        detail = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'folder': 'channels', 'chat': channel.pk},
            HTTP_X_ARIA_OFFLINE_PREFETCH='1',
        )

        self.assertNotContains(detail, 'Offline channel post 4')
        for index in range(5, 15):
            self.assertContains(detail, f'Offline channel post {index}')
        subscription.refresh_from_db()
        self.assertEqual(subscription.last_read_at, last_read_at)

    def test_blocking_preserves_direct_chat_but_prevents_sending_and_requests(self):
        conversation = self.create_conversation()
        ChatMessage.objects.create(
            conversation=conversation,
            sender=self.recipient,
            content='Existing history',
        )
        ProfileNote.objects.create(
            user=self.recipient,
            text='Target note',
            expires_at=timezone.now() + timedelta(hours=24),
        )
        ProfileBlock.objects.create(blocker=self.sender, blocked=self.recipient)

        response = self.post_json(
            reverse('chats:create-request'),
            {'recipient_id': self.recipient.pk},
        )
        self.assertEqual(response.status_code, 403)
        messages_url = reverse('chats:messages', args=[conversation.pk])
        response = self.client.get(messages_url)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [message['content'] for message in response.json()['messages']],
            ['Existing history'],
        )
        response = self.post_json(messages_url, {'content': 'blocked'})
        self.assertEqual(response.status_code, 403)

        search = self.client.get(reverse('chats:search-users'), {'q': 'recipient'})
        self.assertEqual(
            [result['id'] for result in search.json()['results']],
            [self.recipient.pk],
        )
        chat_page = self.client.get(reverse('app'), {'tab': 'chats'})
        self.assertNotContains(chat_page, 'Target note')
        self.assertContains(chat_page, 'Recipient')
        thread = self.client.get(
            reverse('app'),
            {'tab': 'chats', 'chat': str(conversation.pk)},
        )
        self.assertContains(thread, 'Existing history')
        self.assertContains(thread, 'История чата сохранена')
        self.assertNotContains(thread, 'id="chat-composer-form"')

        self.client.force_login(self.recipient)
        response = self.client.get(messages_url)
        self.assertEqual(response.status_code, 200)
        response = self.post_json(messages_url, {'content': 'blocked back'})
        self.assertEqual(response.status_code, 403)

    def test_delete_chats_hides_selected_direct_group_and_request_chats(self):
        conversation = self.create_conversation()
        group = GroupConversation.objects.create(
            creator=self.sender,
            name='Delete practice',
        )
        GroupMember.objects.create(
            group=group,
            user=self.sender,
            role=GroupMember.Role.OWNER,
        )
        message_request = MessageRequest.objects.create(
            sender=self.sender,
            recipient=self.recipient,
            opening_message='Delete this request',
        )

        response = self.post_json(
            reverse('chats:delete-chats'),
            {
                'chat_ids': [
                    str(conversation.pk),
                    f'grp_{group.pk}',
                    f'req_{message_request.pk}',
                ],
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['deleted'], 3)
        membership = ConversationMember.objects.get(
            conversation=conversation,
            user=self.sender,
        )
        self.assertIsNotNone(membership.deleted_at)
        group_membership = GroupMember.objects.get(
            group=group,
            user=self.sender,
        )
        self.assertIsNotNone(group_membership.deleted_at)
        message_request.refresh_from_db()
        self.assertTrue(message_request.hidden_for_sender)
        self.assertFalse(message_request.hidden_for_recipient)

        page = self.client.get(reverse('app'), {'tab': 'chats'})
        self.assertNotContains(page, 'Delete practice')

    def test_chat_api_returns_json_for_anonymous_requests(self):
        self.client.logout()

        response = self.client.get(reverse('chats:search-users'))

        self.assertEqual(response.status_code, 401)
        self.assertEqual(response.json()['error'], 'Войдите в аккаунт, чтобы пользоваться чатами.')

    def test_group_creation_validates_members_and_persists_owner(self):
        ProfileFollow.objects.create(follower=self.sender, followed=self.recipient)
        ProfileFollow.objects.create(follower=self.recipient, followed=self.sender)
        response = self.post_json(
            reverse('chats:create-group'),
            {
                'name': 'Language practice',
                'description': 'Practice together',
                'language': 'general',
                'theme_index': 1,
                'member_ids': [self.recipient.pk],
            },
        )

        self.assertEqual(response.status_code, 201)
        group = GroupConversation.objects.get(pk=response.json()['id'])
        self.assertEqual(group.name, 'Language practice')
        self.assertEqual(group.members.count(), 2)
        self.assertEqual(
            group.members.get(user=self.sender).role,
            GroupMember.Role.OWNER,
        )

    def test_group_creation_normalizes_legacy_language_codes(self):
        ProfileFollow.objects.create(follower=self.sender, followed=self.recipient)
        ProfileFollow.objects.create(follower=self.recipient, followed=self.sender)

        response = self.post_json(
            reverse('chats:create-group'),
            {
                'name': 'Tajik practice',
                'language': 'tg',
                'member_ids': [self.recipient.pk],
            },
        )

        self.assertEqual(response.status_code, 201)
        group = GroupConversation.objects.get(pk=response.json()['id'])
        self.assertEqual(group.language, 'tj')

    def test_mutual_search_lists_mutual_followers_for_group_selection(self):
        outsider = self.outsider
        ProfileFollow.objects.create(follower=self.sender, followed=self.recipient)
        ProfileFollow.objects.create(follower=self.recipient, followed=self.sender)
        ProfileFollow.objects.create(follower=self.sender, followed=outsider)

        response = self.client.get(
            reverse('chats:search-users'),
            {'scope': 'mutual'},
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            [result['id'] for result in response.json()['results']],
            [self.recipient.pk],
        )

        filtered = self.client.get(
            reverse('chats:search-users'),
            {'scope': 'mutual', 'q': 'reci'},
        )
        self.assertEqual(
            [result['id'] for result in filtered.json()['results']],
            [self.recipient.pk],
        )

    def test_group_creation_rejects_non_mutual_member(self):
        ProfileFollow.objects.create(follower=self.sender, followed=self.recipient)

        response = self.post_json(
            reverse('chats:create-group'),
            {
                'name': 'Language practice',
                'member_ids': [self.recipient.pk],
            },
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(GroupConversation.objects.exists())

    def test_group_creation_rejects_invalid_language_and_private_members(self):
        url = reverse('chats:create-group')
        payload = {
            'name': 'Language practice',
            'member_ids': [self.recipient.pk],
        }

        response = self.post_json(url, {**payload, 'language': []})
        self.assertEqual(response.status_code, 400)

        Profile.objects.filter(user=self.recipient).update(public_profile=False)
        response = self.post_json(url, payload)
        self.assertEqual(response.status_code, 404)
        self.assertFalse(GroupConversation.objects.exists())

    def test_group_members_can_be_added_only_when_mutual_and_can_leave(self):
        group = GroupConversation.objects.create(
            creator=self.sender,
            name='Manage practice',
        )
        GroupMember.objects.create(
            group=group,
            user=self.sender,
            role=GroupMember.Role.OWNER,
        )
        GroupMember.objects.create(group=group, user=self.recipient)
        add_url = reverse('chats:add-group-members', args=[group.pk])

        rejected = self.post_json(add_url, {'user_ids': [self.outsider.pk]})
        self.assertEqual(rejected.status_code, 400)
        self.assertFalse(
            GroupMember.objects.filter(group=group, user=self.outsider).exists(),
        )

        ProfileFollow.objects.create(follower=self.sender, followed=self.outsider)
        ProfileFollow.objects.create(follower=self.outsider, followed=self.sender)
        added = self.post_json(add_url, {'user_ids': [self.outsider.pk]})
        self.assertEqual(added.status_code, 200)
        self.assertEqual(added.json()['added'], 1)
        self.assertIsNone(
            GroupMember.objects.get(group=group, user=self.outsider).deleted_at,
        )

        left = self.post_json(
            reverse('chats:leave-group', args=[group.pk]),
            {},
        )
        self.assertEqual(left.status_code, 200)
        self.assertIsNotNone(
            GroupMember.objects.get(group=group, user=self.sender).deleted_at,
        )
        self.assertEqual(
            GroupMember.objects.get(group=group, user=self.recipient).role,
            GroupMember.Role.OWNER,
        )
        group.refresh_from_db()
        self.assertEqual(group.creator, self.recipient)
        self.assertEqual(
            self.client.get(
                reverse('chats:group-messages', args=[group.pk]),
            ).status_code,
            404,
        )

    def test_group_messages_are_restricted_to_members(self):
        group = GroupConversation.objects.create(
            creator=self.sender,
            name='Practice',
        )
        GroupMember.objects.create(
            group=group,
            user=self.sender,
            role=GroupMember.Role.OWNER,
        )
        GroupMember.objects.create(group=group, user=self.recipient)
        url = reverse('chats:group-messages', args=[group.pk])

        response = self.post_json(url, {'content': 'Hello group'})
        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            GroupChatMessage.objects.get(group=group).content,
            'Hello group',
        )

        self.client.force_login(self.outsider)
        response = self.client.get(url)
        self.assertEqual(response.status_code, 404)

    def test_group_message_edit_requires_author_and_active_membership(self):
        group = GroupConversation.objects.create(
            creator=self.sender,
            name='Editing practice',
        )
        GroupMember.objects.create(group=group, user=self.sender)
        GroupMember.objects.create(group=group, user=self.recipient)
        message = GroupChatMessage.objects.create(
            group=group,
            sender=self.sender,
            content='Group original',
        )
        url = reverse(
            'chats:edit-group-message',
            args=[group.pk, message.pk],
        )

        self.client.force_login(self.recipient)
        forbidden = self.client.patch(
            url,
            data=json.dumps({'content': 'Not mine'}),
            content_type='application/json',
        )
        self.assertEqual(forbidden.status_code, 403)

        self.client.force_login(self.sender)
        empty = self.client.patch(
            url,
            data=json.dumps({'content': '  '}),
            content_type='application/json',
        )
        self.assertEqual(empty.status_code, 400)
        edited = self.client.patch(
            url,
            data=json.dumps({'content': 'Group updated'}),
            content_type='application/json',
        )
        self.assertEqual(edited.status_code, 200)
        self.assertEqual(edited.json()['content'], 'Group updated')
        self.assertTrue(edited.json()['is_edited'])

    def test_selected_group_messages_can_only_be_deleted_by_their_author(self):
        group = GroupConversation.objects.create(
            creator=self.sender,
            name='Delete practice',
        )
        GroupMember.objects.create(group=group, user=self.sender)
        GroupMember.objects.create(group=group, user=self.recipient)
        own_message = GroupChatMessage.objects.create(
            group=group,
            sender=self.sender,
            content='Remove this group message',
        )
        peer_message = GroupChatMessage.objects.create(
            group=group,
            sender=self.recipient,
            content='Keep this group message',
        )
        url = reverse('chats:delete-group-messages', args=[group.pk])

        self.client.force_login(self.recipient)
        forbidden = self.post_json(url, {'message_ids': [own_message.pk]})
        self.assertEqual(forbidden.status_code, 403)
        self.assertTrue(
            GroupChatMessage.objects.filter(pk=own_message.pk).exists(),
        )

        self.client.force_login(self.sender)
        mixed = self.post_json(
            url,
            {'message_ids': [own_message.pk, peer_message.pk]},
        )
        self.assertEqual(mixed.status_code, 403)
        self.assertTrue(
            GroupChatMessage.objects.filter(pk=own_message.pk).exists(),
        )

        response = self.post_json(url, {'message_ids': [own_message.pk]})
        self.assertEqual(response.status_code, 200)
        self.assertFalse(
            GroupChatMessage.objects.filter(pk=own_message.pk).exists(),
        )
        self.assertTrue(
            GroupChatMessage.objects.filter(pk=peer_message.pk).exists(),
        )

        self.client.force_login(self.outsider)
        self.assertEqual(
            self.post_json(url, {'message_ids': [peer_message.pk]}).status_code,
            404,
        )

    def test_group_message_history_loads_ten_newest_then_pages_older(self):
        group = GroupConversation.objects.create(
            creator=self.sender,
            name='Paged practice',
        )
        GroupMember.objects.create(group=group, user=self.sender)
        GroupMember.objects.create(group=group, user=self.recipient)
        messages = [
            GroupChatMessage.objects.create(
                group=group,
                sender=self.sender,
                content=f'Group message {index}',
            )
            for index in range(15)
        ]
        url = reverse('chats:group-messages', args=[group.pk])

        recent = self.client.get(url).json()
        self.assertEqual(
            [message['content'] for message in recent['messages']],
            [f'Group message {index}' for index in range(5, 15)],
        )
        self.assertTrue(recent['has_more'])
        self.assertEqual(recent['next_before'], messages[5].pk)

        older = self.client.get(
            url,
            {'before': recent['next_before']},
        ).json()
        self.assertEqual(
            [message['content'] for message in older['messages']],
            [f'Group message {index}' for index in range(5)],
        )
        self.assertFalse(older['has_more'])
        self.assertIsNone(older['next_before'])


class ChatWebSocketTests(TestCase):
    async def test_anonymous_user_cannot_connect(self):
        communicator = WebsocketCommunicator(
            application,
            f'/ws/chats/{uuid.uuid4()}/',
        )

        connected, _ = await communicator.connect()

        self.assertFalse(connected)


class AuthenticatedChatWebSocketTests(TransactionTestCase):
    def setUp(self):
        self.member = User.objects.create_user(username='socket_member')
        self.other_member = User.objects.create_user(username='socket_other')
        self.outsider = User.objects.create_user(username='socket_outsider')
        first_user, second_user = sorted(
            (self.member, self.other_member),
            key=lambda user: user.pk,
        )
        self.conversation = DirectConversation.objects.create(
            first_user=first_user,
            second_user=second_user,
        )
        ConversationMember.objects.create(
            conversation=self.conversation,
            user=self.member,
        )
        ConversationMember.objects.create(
            conversation=self.conversation,
            user=self.other_member,
        )
        self.message_client = Client()
        self.message_client.force_login(self.other_member)

    def _communicator(self, user):
        communicator = WebsocketCommunicator(
            URLRouter(websocket_urlpatterns),
            f'/ws/chats/{self.conversation.pk}/',
        )
        communicator.scope['user'] = user
        return communicator

    def _group_communicator(self, user, group):
        communicator = WebsocketCommunicator(
            URLRouter(websocket_urlpatterns),
            f'/ws/chats/groups/{group.pk}/',
        )
        communicator.scope['user'] = user
        return communicator

    def test_only_conversation_members_connect_and_receive_events(self):
        async def verify_connections_and_delivery():
            member_socket = self._communicator(self.member)
            member_connected, member_detail = await member_socket.connect()
            outsider_socket = self._communicator(self.outsider)
            outsider_connected, _ = await outsider_socket.connect()

            if member_connected:
                response = await sync_to_async(
                    self.message_client.post,
                    thread_sensitive=True,
                )(
                    reverse(
                        'chats:messages',
                        args=[self.conversation.pk],
                    ),
                    data=json.dumps({'content': 'Realtime message'}),
                    content_type='application/json',
                )
                received = await member_socket.receive_json_from()
                await member_socket.disconnect()
            else:
                response = None
                received = None

            return (
                member_connected,
                member_detail,
                outsider_connected,
                response,
                received,
            )

        (
            member_connected,
            member_detail,
            outsider_connected,
            response,
            received,
        ) = async_to_sync(verify_connections_and_delivery)()

        self.assertTrue(member_connected, repr(member_detail))
        self.assertFalse(outsider_connected)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            received,
            {
                'id': ChatMessage.objects.get(conversation=self.conversation).pk,
                'content': 'Realtime message',
                'sender_id': self.other_member.pk,
                'sender_name': self.other_member.username,
                'created_at': ChatMessage.objects.get(
                    conversation=self.conversation,
                ).created_at.isoformat(),
                'updated_at': ChatMessage.objects.get(
                    conversation=self.conversation,
                ).updated_at.isoformat(),
                'is_edited': False,
            },
        )

    def test_message_edits_are_broadcast_to_connected_members(self):
        message = ChatMessage.objects.create(
            conversation=self.conversation,
            sender=self.other_member,
            content='Original realtime text',
        )
        member_socket = self._communicator(self.member)

        async def edit_and_receive():
            connected, detail = await member_socket.connect()
            if not connected:
                return connected, detail, None, None
            response = await sync_to_async(
                self.message_client.patch,
                thread_sensitive=True,
            )(
                reverse(
                    'chats:edit-message',
                    args=[self.conversation.pk, message.pk],
                ),
                data=json.dumps({'content': 'Edited realtime text'}),
                content_type='application/json',
            )
            update = await member_socket.receive_json_from()
            await member_socket.disconnect()
            return connected, detail, response, update

        connected, detail, response, update = async_to_sync(edit_and_receive)()

        self.assertTrue(connected, repr(detail))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(update['type'], 'message_updated')
        self.assertEqual(update['id'], message.pk)
        self.assertEqual(update['content'], 'Edited realtime text')
        self.assertTrue(update['is_edited'])

    def test_message_deletions_are_broadcast_to_connected_members(self):
        message = ChatMessage.objects.create(
            conversation=self.conversation,
            sender=self.other_member,
            content='Remove this realtime text',
        )
        member_socket = self._communicator(self.member)

        async def delete_and_receive():
            connected, detail = await member_socket.connect()
            if not connected:
                return connected, detail, None, None
            response = await sync_to_async(
                self.message_client.post,
                thread_sensitive=True,
            )(
                reverse(
                    'chats:delete-messages',
                    args=[self.conversation.pk],
                ),
                data=json.dumps({'message_ids': [message.pk]}),
                content_type='application/json',
            )
            update = await member_socket.receive_json_from()
            await member_socket.disconnect()
            return connected, detail, response, update

        connected, detail, response, update = async_to_sync(delete_and_receive)()

        self.assertTrue(connected, repr(detail))
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            update,
            {'type': 'messages_deleted', 'message_ids': [message.pk]},
        )
        self.assertFalse(ChatMessage.objects.filter(pk=message.pk).exists())

    def test_recipient_delivery_ack_updates_sender_message_status(self):
        sender_socket = self._communicator(self.other_member)
        recipient_socket = self._communicator(self.member)

        async def verify_delivery_ack():
            sender_connected, _ = await sender_socket.connect()
            recipient_connected, _ = await recipient_socket.connect()
            if not sender_connected or not recipient_connected:
                return sender_connected, recipient_connected, None, None, None

            response = await sync_to_async(
                self.message_client.post,
                thread_sensitive=True,
            )(
                reverse('chats:messages', args=[self.conversation.pk]),
                data=json.dumps({'content': 'Delivery receipt'}),
                content_type='application/json',
            )
            sender_message = await sender_socket.receive_json_from()
            recipient_message = await recipient_socket.receive_json_from()
            await recipient_socket.send_json_to({
                'type': 'delivered',
                'message_id': recipient_message['id'],
            })
            delivery = await sender_socket.receive_json_from()
            history = await sync_to_async(
                self.message_client.get,
                thread_sensitive=True,
            )(reverse('chats:messages', args=[self.conversation.pk]))
            await sender_socket.disconnect()
            await recipient_socket.disconnect()
            return (
                sender_connected,
                recipient_connected,
                response,
                sender_message,
                delivery,
                history,
            )

        (
            sender_connected,
            recipient_connected,
            response,
            sender_message,
            delivery,
            history,
        ) = async_to_sync(verify_delivery_ack)()

        self.assertTrue(sender_connected)
        self.assertTrue(recipient_connected)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(sender_message['content'], 'Delivery receipt')
        self.assertEqual(delivery['type'], 'delivery')
        self.assertTrue(delivery['delivered'])
        self.assertEqual(
            history.json()['messages'][0]['delivery_status'],
            'delivered',
        )
        message = ChatMessage.objects.get(content='Delivery receipt')
        self.assertIsNotNone(message.delivered_at)
        page = self.message_client.get(
            reverse('app'),
            {'tab': 'chats', 'chat': str(self.conversation.pk)},
        )
        self.assertContains(page, 'msg-delivery-status')
        self.assertContains(page, '✓✓')

    def test_group_message_delivery_waits_for_every_active_recipient(self):
        group = GroupConversation.objects.create(
            creator=self.other_member,
            name='Delivery receipts',
        )
        GroupMember.objects.create(group=group, user=self.other_member)
        GroupMember.objects.create(group=group, user=self.member)
        GroupMember.objects.create(group=group, user=self.outsider)
        sender_socket = self._group_communicator(self.other_member, group)
        first_recipient_socket = self._group_communicator(self.member, group)
        second_recipient_socket = self._group_communicator(self.outsider, group)

        async def verify_group_delivery_acknowledgements():
            connected = [
                await sender_socket.connect(),
                await first_recipient_socket.connect(),
                await second_recipient_socket.connect(),
            ]
            if not all(status for status, _ in connected):
                return connected, None, None, None

            response = await sync_to_async(
                self.message_client.post,
                thread_sensitive=True,
            )(
                reverse('chats:group-messages', args=[group.pk]),
                data=json.dumps({'content': 'Group delivery receipt'}),
                content_type='application/json',
            )
            sender_message = await sender_socket.receive_json_from()
            first_message = await first_recipient_socket.receive_json_from()
            second_message = await second_recipient_socket.receive_json_from()
            await first_recipient_socket.send_json_to({
                'type': 'delivered',
                'message_id': first_message['id'],
            })
            await second_recipient_socket.send_json_to({
                'type': 'delivered',
                'message_id': second_message['id'],
            })
            delivery = await sender_socket.receive_json_from()
            history = await sync_to_async(
                self.message_client.get,
                thread_sensitive=True,
            )(reverse('chats:group-messages', args=[group.pk]))
            await sender_socket.disconnect()
            await first_recipient_socket.disconnect()
            await second_recipient_socket.disconnect()
            return connected, response, sender_message, delivery, history

        connected, response, sender_message, delivery, history = async_to_sync(
            verify_group_delivery_acknowledgements,
        )()

        self.assertTrue(all(status for status, _ in connected))
        self.assertEqual(response.status_code, 201)
        self.assertEqual(sender_message['content'], 'Group delivery receipt')
        self.assertEqual(delivery['type'], 'delivery')
        self.assertTrue(delivery['delivered'])
        self.assertEqual(
            history.json()['messages'][0]['delivery_status'],
            'delivered',
        )
        message = GroupChatMessage.objects.get(content='Group delivery receipt')
        self.assertEqual(message.deliveries.count(), 2)
        page = self.message_client.get(
            reverse('app'),
            {'tab': 'chats', 'chat': f'grp_{group.pk}'},
        )
        self.assertContains(page, 'msg-delivery-status')
        self.assertContains(page, '✓✓')

    def test_blocked_users_can_still_connect_to_read_only_direct_chat(self):
        ProfileBlock.objects.create(
            blocker=self.member,
            blocked=self.other_member,
        )
        communicator = self._communicator(self.member)

        async def verify_connection():
            connected, _ = await communicator.connect()
            if connected:
                await communicator.disconnect()
            return connected

        connected = async_to_sync(verify_connection)()
        self.assertTrue(connected)
