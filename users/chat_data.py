"""Compatibility imports for chat data moved into the chats app."""

from chats.channel_data import get_channel_data, should_show_language_tag
from chats.selectors import (
    CHAT_FOLDERS,
    CHAT_GRADIENTS,
    get_chat_page_data,
    get_unread_counts,
)
from interface.country_catalog import COUNTRY_OFFICIAL_LANGUAGES
from interface.language_catalog import LANGUAGE_COUNTRY_CODES

__all__ = [
    'CHAT_FOLDERS',
    'CHAT_GRADIENTS',
    'COUNTRY_OFFICIAL_LANGUAGES',
    'LANGUAGE_COUNTRY_CODES',
    'get_channel_data',
    'get_chat_page_data',
    'get_unread_counts',
    'should_show_language_tag',
]
