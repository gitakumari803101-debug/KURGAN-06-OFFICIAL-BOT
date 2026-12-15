import { BotConfig } from './types';

function pyStr(value: string): string {
  return JSON.stringify(value);
}

export interface GeneratedFile {
  path: string;
  label: string;
  language: 'python' | 'text' | 'env';
  description: string;
  content: string;
}

export function generateRequirementsTxt(): string {
  return [
    '# KURGAN 06 | OFFICIAL BOT — Python Dependencies',
    '# Compatible with Android (Pydroid 3), Replit, and Linux VPS (Python 3.10+)',
    'discord.py>=2.4.0',
    'aiosqlite>=0.20.0',
    'python-dotenv>=1.0.1',
    '',
  ].join('\n');
}

export function generateEnvTemplate(config: BotConfig): string {
  return [
    '# KURGAN 06 | OFFICIAL BOT — Public Bot Environment Configuration',
    '# No GUILD_ID required: slash commands sync globally across all Discord servers.',
    '# SECURITY: Keep your token strictly in .env or your cloud host Secrets panel.',
    'DISCORD_TOKEN="PASTE_YOUR_DISCORD_BOT_TOKEN_HERE"',
    `PORT="${config.keepAlivePort}"`,
    `DB_PATH="${config.databasePath}"`,
    '',
  ].join('\n');
}

export function generateDockerfile(config: BotConfig): string {
  return [
    '# KURGAN 06 | OFFICIAL BOT — 24/7 Production Container (Render / Railway / Koyeb / Fly.io)',
    'FROM python:3.11-slim',
    '',
    'WORKDIR /app',
    'ENV PYTHONDONTWRITEBYTECODE=1',
    'ENV PYTHONUNBUFFERED=1',
    `ENV PORT=${config.keepAlivePort}`,
    '',
    'COPY requirements.txt .',
    'RUN pip install --no-cache-dir -r requirements.txt',
    '',
    'COPY main.py .',
    '',
    `EXPOSE ${config.keepAlivePort}`,
    'CMD ["python", "main.py"]',
    '',
  ].join('\n');
}

export function generateProcfile(): string {
  return [
    '# KURGAN 06 | OFFICIAL BOT — PaaS Process Declaration (Railway / Render / Heroku)',
    'web: python main.py',
    '',
  ].join('\n');
}

export function generateSingleFileMainPy(config: BotConfig): string {
  const milestonesDict = config.milestones
    .filter((m) => m.level > 0 && m.roleName.trim().length > 0)
    .sort((a, b) => a.level - b.level)
    .map((m) => `    ${m.level}: ${pyStr(m.roleName.trim())},`)
    .join('\n');

  const rankListPy = [
    config.roles.leader,
    config.roles.deputy,
    config.roles.highCommand,
    config.roles.captains,
    config.roles.soldiers,
    config.roles.recruits,
  ]
    .map((r) => `    ${pyStr(r)},`)
    .join('\n');

  return `"""
${config.botName}
Production-ready Discord Bot built with discord.py v2.0+ (app_commands + discord.ui)
Storage: aiosqlite (zero-setup local SQLite) | Secrets: python-dotenv
Compatible with Android (Pydroid 3), Replit, and standard Linux/Windows VPS hosts.

Required Discord Developer Portal Privileged Gateway Intents:
  1. Presence Intent
  2. Server Members Intent
  3. Message Content Intent
"""

from __future__ import annotations

import asyncio
import datetime
import io
import os
import platform
import random
import re
import time
from collections import defaultdict, deque
from pathlib import Path
from typing import Literal, Optional

import aiosqlite
import discord
from discord import app_commands
from discord.ext import commands
from dotenv import load_dotenv

# =============================================================================
# CONFIGURATION & THEME CONSTANTS
# =============================================================================

load_dotenv()

DISCORD_TOKEN: str = os.getenv("DISCORD_TOKEN", "").strip()
DB_PATH: str = os.getenv("DB_PATH", ${pyStr(config.databasePath)}).strip() or "kurgan06.db"
KEEP_ALIVE_ENABLED: bool = ${config.keepAliveEnabled ? 'True' : 'False'}
KEEP_ALIVE_PORT: int = int(os.getenv("PORT", "${config.keepAlivePort}"))

BOT_IDENTITY: str = ${pyStr(config.botName)}
FOOTER_TEXT: str = ${pyStr(config.footerText)}
COMMAND_PREFIX: str = ${pyStr(config.commandPrefix)}
NICKNAME_PREFIX: str = ${pyStr(config.nicknamePrefix)}

# Official KURGAN 06 High-Contrast Embed Palette
COLOR_CRIMSON: int = 0xDC143C      # Alerts, moderation, strikes, war announcements
COLOR_ROYAL_BLUE: int = 0x1E90FF   # Official info, verification, tickets, utilities
COLOR_GOLD: int = 0xFFD700         # Ranks, leaderboard, roster, promotions

# Role Names (must match your Discord server roles)
RANK_HIERARCHY: list[str] = [
${rankListPy}
]
ROLE_HIGH_COMMAND: str = ${pyStr(config.roles.highCommand)}
ROLE_LEADER: str = ${pyStr(config.roles.leader)}
ROLE_DEPUTY: str = ${pyStr(config.roles.deputy)}
ROLE_RECRUIT: str = ${pyStr(config.roles.recruits)}
ROLE_MEMBER: str = ${pyStr(config.roles.member)}
ROLE_FACTION: str = ${pyStr(config.roles.faction)}

# Channel Names
CH_VERIFY_LOGS: str = ${pyStr(config.channels.verificationLogs)}
CH_RANK_LOGS: str = ${pyStr(config.channels.rankLogs)}
CH_MOD_LOGS: str = ${pyStr(config.channels.modLogs)}
CH_TICKET_LOGS: str = ${pyStr(config.channels.ticketLogs)}
CAT_TICKETS: str = ${pyStr(config.channels.ticketCategory)}

# Automation Thresholds
STRIKE_ALERT_THRESHOLD: int = ${config.strikeAlertThreshold}
XP_COOLDOWN_SECONDS: int = ${config.xpCooldownSeconds}
XP_MIN_GAIN: int = ${config.xpMin}
XP_MAX_GAIN: int = ${config.xpMax}
ANTI_INVITE_ENABLED: bool = ${config.antiInviteEnabled ? 'True' : 'False'}
ANTI_SPAM_ENABLED: bool = ${config.antiSpamEnabled ? 'True' : 'False'}

MILESTONE_ROLES: dict[int, str] = {
${milestonesDict}
}

INVITE_REGEX = re.compile(
    r"(?:https?://)?(?:www\\.)?(?:discord\\.(?:gg|io|me|li)|discord(?:app)?\\.com/invite)/[A-Za-z0-9-]+",
    re.IGNORECASE,
)

TRANSCRIPTS_DIR = Path("transcripts")
TRANSCRIPTS_DIR.mkdir(exist_ok=True)


# =============================================================================
# EMBED & PERMISSION HELPERS
# =============================================================================

def make_embed(
    title: str,
    description: str = "",
    color: int = COLOR_ROYAL_BLUE,
    author_icon: Optional[str] = None,
) -> discord.Embed:
    """Create a standardized high-contrast KURGAN 06 embed with UTC timestamp and footer."""
    embed = discord.Embed(
        title=title,
        description=description,
        color=color,
        timestamp=discord.utils.utcnow(),
    )
    embed.set_footer(text=FOOTER_TEXT, icon_url=author_icon)
    return embed


def is_high_command(member: discord.abc.User) -> bool:
    """Check whether a member is Administrator or holds Leader / Deputy / High Command."""
    if not isinstance(member, discord.Member):
        return False
    if member.guild_permissions.administrator:
        return True
    allowed_names = {
        ROLE_LEADER.lower(),
        ROLE_DEPUTY.lower(),
        ROLE_HIGH_COMMAND.lower(),
    }
    return any(role.name.lower() in allowed_names for role in member.roles)


def high_command_only():
    """App command check restricting execution to High Command and server Administrators."""
    async def predicate(interaction: discord.Interaction) -> bool:
        if interaction.guild is None or not isinstance(interaction.user, discord.Member):
            raise app_commands.CheckFailure("This command can only be used inside the KURGAN 06 server.")
        if is_high_command(interaction.user):
            return True
        raise app_commands.CheckFailure(
            f"Access Denied: Requires @{ROLE_HIGH_COMMAND}, @{ROLE_DEPUTY}, @{ROLE_LEADER}, or Administrator."
        )
    return app_commands.check(predicate)


def find_role(guild: discord.Guild, role_name: str) -> Optional[discord.Role]:
    """Case-insensitive role lookup by name."""
    target = role_name.lower()
    for role in guild.roles:
        if role.name.lower() == target:
            return role
    return None


def find_text_channel(guild: discord.Guild, channel_name: str) -> Optional[discord.TextChannel]:
    """Case-insensitive text channel lookup by name."""
    target = channel_name.lower().lstrip("#")
    for ch in guild.text_channels:
        if ch.name.lower() == target:
            return ch
    return None


def get_member_faction_rank(member: discord.Member) -> str:
    """Return the highest KURGAN 06 hierarchy rank held by the member."""
    member_role_names = {r.name.lower() for r in member.roles}
    for rank_name in RANK_HIERARCHY:
        if rank_name.lower() in member_role_names:
            return rank_name
    return "Unranked"


def xp_for_level(level: int) -> int:
    """Total XP threshold required to reach the next level."""
    return 100 * (level ** 2) + 150 * level + 100


def render_progress_bar(current_xp: int, required_xp: int, length: int = 12) -> str:
    """Render a clean monospace progress bar for /rank."""
    ratio = max(0.0, min(1.0, current_xp / max(1, required_xp)))
    filled = int(round(ratio * length))
    return f"[{'█' * filled}{'░' * (length - filled)}] {int(ratio * 100)}%"


# =============================================================================
# ASYNC SQLITE DATABASE LAYER (ZERO-SETUP LOCAL PERSISTENCE)
# =============================================================================

class Database:
    def __init__(self, path: str) -> None:
        self.path = path

    async def init(self) -> None:
        async with aiosqlite.connect(self.path) as db:
            await db.executescript(
                """
                CREATE TABLE IF NOT EXISTS verifications (
                    log_message_id INTEGER PRIMARY KEY,
                    guild_id INTEGER NOT NULL,
                    user_id INTEGER NOT NULL,
                    rp_name TEXT NOT NULL,
                    ingame_id TEXT NOT NULL,
                    recruiter TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'pending',
                    reviewed_by INTEGER,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS war_events (
                    message_id INTEGER PRIMARY KEY,
                    guild_id INTEGER NOT NULL,
                    channel_id INTEGER NOT NULL,
                    event_type TEXT NOT NULL,
                    event_time TEXT NOT NULL,
                    location TEXT NOT NULL,
                    notes TEXT NOT NULL,
                    created_by INTEGER NOT NULL
                );

                CREATE TABLE IF NOT EXISTS war_rsvps (
                    message_id INTEGER NOT NULL,
                    user_id INTEGER NOT NULL,
                    status TEXT NOT NULL,
                    PRIMARY KEY (message_id, user_id)
                );

                CREATE TABLE IF NOT EXISTS strikes (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id INTEGER NOT NULL,
                    user_id INTEGER NOT NULL,
                    moderator_id INTEGER NOT NULL,
                    reason TEXT NOT NULL,
                    active INTEGER NOT NULL DEFAULT 1,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS mod_cases (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    guild_id INTEGER NOT NULL,
                    guild_case_num INTEGER NOT NULL,
                    action TEXT NOT NULL,
                    moderator_id INTEGER NOT NULL,
                    target_id TEXT NOT NULL,
                    reason TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS tickets (
                    channel_id INTEGER PRIMARY KEY,
                    guild_id INTEGER NOT NULL,
                    user_id INTEGER NOT NULL,
                    category TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'open',
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS user_xp (
                    guild_id INTEGER NOT NULL,
                    user_id INTEGER NOT NULL,
                    xp INTEGER NOT NULL DEFAULT 0,
                    level INTEGER NOT NULL DEFAULT 0,
                    messages INTEGER NOT NULL DEFAULT 0,
                    PRIMARY KEY (guild_id, user_id)
                );
                """
            )
            await db.commit()

    async def save_verification(
        self,
        log_message_id: int,
        guild_id: int,
        user_id: int,
        rp_name: str,
        ingame_id: str,
        recruiter: str,
    ) -> None:
        async with aiosqlite.connect(self.path) as db:
            await db.execute(
                """
                INSERT OR REPLACE INTO verifications
                (log_message_id, guild_id, user_id, rp_name, ingame_id, recruiter, status, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
                """,
                (
                    log_message_id,
                    guild_id,
                    user_id,
                    rp_name,
                    ingame_id,
                    recruiter,
                    discord.utils.utcnow().isoformat(),
                ),
            )
            await db.commit()

    async def get_verification(self, log_message_id: int) -> Optional[dict]:
        async with aiosqlite.connect(self.path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute(
                "SELECT * FROM verifications WHERE log_message_id = ?",
                (log_message_id,),
            ) as cur:
                row = await cur.fetchone()
                return dict(row) if row else None

    async def update_verification_status(
        self, log_message_id: int, status: str, reviewer_id: int
    ) -> None:
        async with aiosqlite.connect(self.path) as db:
            await db.execute(
                "UPDATE verifications SET status = ?, reviewed_by = ? WHERE log_message_id = ?",
                (status, reviewer_id, log_message_id),
            )
            await db.commit()

    async def save_war_event(
        self,
        message_id: int,
        guild_id: int,
        channel_id: int,
        event_type: str,
        event_time: str,
        location: str,
        notes: str,
        created_by: int,
    ) -> None:
        async with aiosqlite.connect(self.path) as db:
            await db.execute(
                """
                INSERT OR REPLACE INTO war_events
                (message_id, guild_id, channel_id, event_type, event_time, location, notes, created_by)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (message_id, guild_id, channel_id, event_type, event_time, location, notes, created_by),
            )
            await db.commit()

    async def set_war_rsvp(self, message_id: int, user_id: int, status: str) -> tuple[list[int], list[int]]:
        async with aiosqlite.connect(self.path) as db:
            await db.execute(
                """
                INSERT INTO war_rsvps (message_id, user_id, status)
                VALUES (?, ?, ?)
                ON CONFLICT(message_id, user_id) DO UPDATE SET status = excluded.status
                """,
                (message_id, user_id, status),
            )
            await db.commit()
            async with db.execute(
                "SELECT user_id, status FROM war_rsvps WHERE message_id = ?",
                (message_id,),
            ) as cur:
                rows = await cur.fetchall()
        ready = [row[0] for row in rows if row[1] == "ready"]
        cant_join = [row[0] for row in rows if row[1] == "cant_join"]
        return ready, cant_join

    async def modify_strike(
        self, guild_id: int, user_id: int, moderator_id: int, action: str, reason: str
    ) -> int:
        async with aiosqlite.connect(self.path) as db:
            if action == "Add":
                await db.execute(
                    """
                    INSERT INTO strikes (guild_id, user_id, moderator_id, reason, active, created_at)
                    VALUES (?, ?, ?, ?, 1, ?)
                    """,
                    (guild_id, user_id, moderator_id, reason, discord.utils.utcnow().isoformat()),
                )
            else:
                await db.execute(
                    """
                    UPDATE strikes SET active = 0
                    WHERE id = (
                        SELECT id FROM strikes
                        WHERE guild_id = ? AND user_id = ? AND active = 1
                        ORDER BY id DESC LIMIT 1
                    )
                    """,
                    (guild_id, user_id),
                )
            await db.commit()
            async with db.execute(
                "SELECT COUNT(*) FROM strikes WHERE guild_id = ? AND user_id = ? AND active = 1",
                (guild_id, user_id),
            ) as cur:
                count_row = await cur.fetchone()
                return int(count_row[0]) if count_row else 0

    async def create_mod_case(
        self, guild_id: int, action: str, moderator_id: int, target_id: str, reason: str
    ) -> int:
        """Create an isolated per-server sequential moderation case ID (Public Bot safe)."""
        async with aiosqlite.connect(self.path) as db:
            async with db.execute(
                "SELECT COALESCE(MAX(guild_case_num), 0) + 1 FROM mod_cases WHERE guild_id = ?",
                (guild_id,),
            ) as cur:
                row = await cur.fetchone()
                next_num = int(row[0]) if row else 1

            await db.execute(
                """
                INSERT INTO mod_cases (guild_id, guild_case_num, action, moderator_id, target_id, reason, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (guild_id, next_num, action, moderator_id, target_id, reason, discord.utils.utcnow().isoformat()),
            )
            await db.commit()
            return next_num

    async def create_ticket(self, channel_id: int, guild_id: int, user_id: int, category: str) -> None:
        async with aiosqlite.connect(self.path) as db:
            await db.execute(
                """
                INSERT OR REPLACE INTO tickets (channel_id, guild_id, user_id, category, status, created_at)
                VALUES (?, ?, ?, ?, 'open', ?)
                """,
                (channel_id, guild_id, user_id, category, discord.utils.utcnow().isoformat()),
            )
            await db.commit()

    async def get_ticket(self, channel_id: int) -> Optional[dict]:
        async with aiosqlite.connect(self.path) as db:
            db.row_factory = aiosqlite.Row
            async with db.execute(
                "SELECT * FROM tickets WHERE channel_id = ?",
                (channel_id,),
            ) as cur:
                row = await cur.fetchone()
                return dict(row) if row else None

    async def close_ticket(self, channel_id: int) -> None:
        async with aiosqlite.connect(self.path) as db:
            await db.execute(
                "UPDATE tickets SET status = 'closed' WHERE channel_id = ?",
                (channel_id,),
            )
            await db.commit()

    async def add_xp(self, guild_id: int, user_id: int, amount: int) -> tuple[int, int, bool]:
        """Increment XP and compute level ups. Returns (new_xp, new_level, leveled_up)."""
        async with aiosqlite.connect(self.path) as db:
            async with db.execute(
                "SELECT xp, level, messages FROM user_xp WHERE guild_id = ? AND user_id = ?",
                (guild_id, user_id),
            ) as cur:
                row = await cur.fetchone()

            if row:
                xp, level, messages = int(row[0]) + amount, int(row[1]), int(row[2]) + 1
            else:
                xp, level, messages = amount, 0, 1

            leveled_up = False
            while xp >= xp_for_level(level):
                xp -= xp_for_level(level)
                level += 1
                leveled_up = True

            await db.execute(
                """
                INSERT INTO user_xp (guild_id, user_id, xp, level, messages)
                VALUES (?, ?, ?, ?, ?)
                ON CONFLICT(guild_id, user_id)
                DO UPDATE SET xp = excluded.xp, level = excluded.level, messages = excluded.messages
                """,
                (guild_id, user_id, xp, level, messages),
            )
            await db.commit()
            return xp, level, leveled_up

    async def get_user_xp(self, guild_id: int, user_id: int) -> tuple[int, int, int]:
        async with aiosqlite.connect(self.path) as db:
            async with db.execute(
                "SELECT xp, level, messages FROM user_xp WHERE guild_id = ? AND user_id = ?",
                (guild_id, user_id),
            ) as cur:
                row = await cur.fetchone()
                if not row:
                    return 0, 0, 0
                return int(row[0]), int(row[1]), int(row[2])

    async def get_leaderboard(self, guild_id: int, limit: int = 10) -> list[tuple[int, int, int, int]]:
        async with aiosqlite.connect(self.path) as db:
            async with db.execute(
                """
                SELECT user_id, level, xp, messages FROM user_xp
                WHERE guild_id = ?
                ORDER BY level DESC, xp DESC
                LIMIT ?
                """,
                (guild_id, limit),
            ) as cur:
                rows = await cur.fetchall()
                return [(int(r[0]), int(r[1]), int(r[2]), int(r[3])) for r in rows]


# =============================================================================
# MODULE 1: VERIFICATION & ONBOARDING PERSISTENT UI
# =============================================================================

class VerificationModal(discord.ui.Modal, title="KURGAN 06 — Official Verification"):
    rp_name = discord.ui.TextInput(
        label="In-Game Name (RP Name)",
        placeholder="e.g. Viktor Volkov",
        min_length=2,
        max_length=24,
        required=True,
    )
    ingame_id = discord.ui.TextInput(
        label="In-Game ID / Level",
        placeholder="e.g. ID #4821 | Level 34",
        min_length=1,
        max_length=32,
        required=True,
    )
    recruiter = discord.ui.TextInput(
        label="Recruiter Name",
        placeholder="e.g. [K06] Dmitri or None",
        min_length=2,
        max_length=32,
        required=True,
    )

    def __init__(self, bot: "KurganBot") -> None:
        super().__init__()
        self.bot = bot

    async def on_submit(self, interaction: discord.Interaction) -> None:
        if interaction.guild is None or not isinstance(interaction.user, discord.Member):
            return

        member = interaction.user
        guild = interaction.guild
        rp_clean = self.rp_name.value.strip()
        id_clean = self.ingame_id.value.strip()
        recruiter_clean = self.recruiter.value.strip()

        # Assign @Recruit and @Member roles if they exist on the server
        roles_assigned: list[str] = []
        for role_name in (ROLE_RECRUIT, ROLE_MEMBER):
            role = find_role(guild, role_name)
            if role and role not in member.roles:
                try:
                    await member.add_roles(role, reason="KURGAN 06 Verification Onboarding")
                    roles_assigned.append(role.mention)
                except discord.Forbidden:
                    pass

        # Update server nickname to [K06] <In-Game Name>
        new_nick = f"{NICKNAME_PREFIX} {rp_clean}"[:32]
        nick_note = f"Updated to \`{new_nick}\`"
        try:
            await member.edit(nick=new_nick, reason="KURGAN 06 Official Verification")
        except discord.Forbidden:
            nick_note = "Skipped (Bot role must be higher than member / server owner)"

        # Log application to #verification-logs with High Command Approve/Deny buttons
        log_channel = find_text_channel(guild, CH_VERIFY_LOGS)
        if log_channel:
            log_embed = make_embed(
                title="INCOMING FACTION VERIFICATION",
                description=(
                    f"\`\`\`ini\\n"
                    f"[ APPLICANT ]  {member} ({member.id})\\n"
                    f"[ RP NAME   ]  {rp_clean}\\n"
                    f"[ ID / LVL  ]  {id_clean}\\n"
                    f"[ RECRUITER ]  {recruiter_clean}\\n"
                    f"[ STATUS    ]  PENDING HIGH COMMAND REVIEW\\n"
                    f"\`\`\`"
                ),
                color=COLOR_ROYAL_BLUE,
            )
            log_embed.add_field(
                name="Auto-Onboarding Actions",
                value=f"**Nickname:** {nick_note}\\n**Roles Added:** {', '.join(roles_assigned) if roles_assigned else 'None configured'}",
                inline=False,
            )
            log_embed.set_thumbnail(url=member.display_avatar.url)
            log_msg = await log_channel.send(
                embed=log_embed,
                view=VerificationReviewView(self.bot),
            )
            await self.bot.db.save_verification(
                log_msg.id, guild.id, member.id, rp_clean, id_clean, recruiter_clean
            )

        confirm_embed = make_embed(
            title="VERIFICATION SUBMITTED",
            description=(
                f"Welcome to **KURGAN 06**, {member.mention}.\\n"
                f"\`\`\`yaml\\n"
                f"Nickname:  {new_nick}\\n"
                f"ID/Level:  {id_clean}\\n"
                f"Recruiter: {recruiter_clean}\\n"
                f"\`\`\`"
            ),
            color=COLOR_ROYAL_BLUE,
        )
        await interaction.response.send_message(embed=confirm_embed, ephemeral=True)


class VerificationPanelView(discord.ui.View):
    """Persistent verification button registered in setup_hook()."""

    def __init__(self, bot: "KurganBot") -> None:
        super().__init__(timeout=None)
        self.bot = bot

    @discord.ui.button(
        label="Verify & Join",
        style=discord.ButtonStyle.primary,
        custom_id="k06:verify:open",
    )
    async def open_verify_modal(
        self, interaction: discord.Interaction, _button: discord.ui.Button
    ) -> None:
        await interaction.response.send_modal(VerificationModal(self.bot))


class VerificationReviewView(discord.ui.View):
    """Persistent High Command Approve / Deny controls for #verification-logs."""

    def __init__(self, bot: "KurganBot") -> None:
        super().__init__(timeout=None)
        self.bot = bot

    async def _handle_decision(
        self, interaction: discord.Interaction, decision: Literal["approved", "denied"]
    ) -> None:
        if interaction.guild is None or interaction.message is None:
            return
        if not is_high_command(interaction.user):
            err = make_embed(
                title="ACCESS DENIED",
                description="Only **High Command** or Administrators can review verification applications.",
                color=COLOR_CRIMSON,
            )
            await interaction.response.send_message(embed=err, ephemeral=True)
            return

        record = await self.bot.db.get_verification(interaction.message.id)
        if not record:
            await interaction.response.send_message(
                embed=make_embed("RECORD NOT FOUND", "Application entry was not found in SQLite.", COLOR_CRIMSON),
                ephemeral=True,
            )
            return

        await self.bot.db.update_verification_status(interaction.message.id, decision, interaction.user.id)
        member = interaction.guild.get_member(record["user_id"])

        if member:
            if decision == "approved":
                faction_role = find_role(interaction.guild, ROLE_FACTION)
                if faction_role and faction_role not in member.roles:
                    try:
                        await member.add_roles(faction_role, reason=f"Approved by {interaction.user}")
                    except discord.Forbidden:
                        pass
            else:
                for role_name in (ROLE_RECRUIT, ROLE_MEMBER):
                    r = find_role(interaction.guild, role_name)
                    if r and r in member.roles:
                        try:
                            await member.remove_roles(r, reason=f"Denied by {interaction.user}")
                        except discord.Forbidden:
                            pass

        updated_embed = make_embed(
            title=f"VERIFICATION {decision.upper()}",
            description=(
                f"\`\`\`ini\\n"
                f"[ APPLICANT ]  {member.mention if member else record['user_id']}\\n"
                f"[ RP NAME   ]  {record['rp_name']}\\n"
                f"[ ID / LVL  ]  {record['ingame_id']}\\n"
                f"[ RECRUITER ]  {record['recruiter']}\\n"
                f"[ DECISION  ]  {decision.upper()} BY {interaction.user}\\n"
                f"\`\`\`"
            ),
            color=COLOR_GOLD if decision == "approved" else COLOR_CRIMSON,
        )
        for child in self.children:
            if isinstance(child, discord.ui.Button):
                child.disabled = True
        await interaction.response.edit_message(embed=updated_embed, view=self)

    @discord.ui.button(
        label="Approve",
        style=discord.ButtonStyle.success,
        custom_id="k06:verify:approve",
    )
    async def approve_btn(self, interaction: discord.Interaction, _button: discord.ui.Button) -> None:
        await self._handle_decision(interaction, "approved")

    @discord.ui.button(
        label="Deny",
        style=discord.ButtonStyle.danger,
        custom_id="k06:verify:deny",
    )
    async def deny_btn(self, interaction: discord.Interaction, _button: discord.ui.Button) -> None:
        await self._handle_decision(interaction, "denied")


# =============================================================================
# MODULE 2: WAR ANNOUNCEMENT PERSISTENT RSVP VIEW
# =============================================================================

class WarRSVPView(discord.ui.View):
    """Persistent RSVP tracker surviving restarts via SQLite war_rsvps table."""

    def __init__(self, bot: "KurganBot") -> None:
        super().__init__(timeout=None)
        self.bot = bot

    async def _record_rsvp(self, interaction: discord.Interaction, status: str) -> None:
        if interaction.message is None or not interaction.message.embeds:
            return
        ready_ids, cant_ids = await self.bot.db.set_war_rsvp(
            interaction.message.id, interaction.user.id, status
        )

        embed = interaction.message.embeds[0].copy()
        ready_text = "\\n".join(f"• <@{uid}>" for uid in ready_ids) or "None yet"
        cant_text = "\\n".join(f"• <@{uid}>" for uid in cant_ids) or "None yet"

        # Update the last two RSVP fields cleanly
        new_fields = [f for f in embed.fields if not f.name.startswith(("I'm Ready", "Can't Join"))]
        embed.clear_fields()
        for f in new_fields:
            embed.add_field(name=f.name, value=f.value, inline=f.inline)
        embed.add_field(name=f"I'm Ready ({len(ready_ids)})", value=ready_text[:1024], inline=True)
        embed.add_field(name=f"Can't Join ({len(cant_ids)})", value=cant_text[:1024], inline=True)

        await interaction.response.edit_message(embed=embed, view=self)

    @discord.ui.button(
        label="I'm Ready",
        style=discord.ButtonStyle.success,
        custom_id="k06:war:ready",
    )
    async def ready_btn(self, interaction: discord.Interaction, _button: discord.ui.Button) -> None:
        await self._record_rsvp(interaction, "ready")

    @discord.ui.button(
        label="Can't Join",
        style=discord.ButtonStyle.secondary,
        custom_id="k06:war:cant_join",
    )
    async def cant_join_btn(self, interaction: discord.Interaction, _button: discord.ui.Button) -> None:
        await self._record_rsvp(interaction, "cant_join")


# =============================================================================
# MODULE 3: TICKET & SUPPORT PERSISTENT VIEWS
# =============================================================================

class TicketCloseView(discord.ui.View):
    """Persistent Close Ticket button that saves a .txt transcript before deleting."""

    def __init__(self, bot: "KurganBot") -> None:
        super().__init__(timeout=None)
        self.bot = bot

    @discord.ui.button(
        label="Close Ticket",
        style=discord.ButtonStyle.danger,
        custom_id="k06:ticket:close",
    )
    async def close_ticket_btn(
        self, interaction: discord.Interaction, button: discord.ui.Button
    ) -> None:
        if interaction.guild is None or not isinstance(interaction.channel, discord.TextChannel):
            return

        ticket_data = await self.bot.db.get_ticket(interaction.channel.id)
        is_owner = ticket_data and ticket_data["user_id"] == interaction.user.id
        if not (is_owner or is_high_command(interaction.user)):
            await interaction.response.send_message(
                embed=make_embed("ACCESS DENIED", "Only the ticket creator or High Command can close this ticket.", COLOR_CRIMSON),
                ephemeral=True,
            )
            return

        button.disabled = True
        await interaction.response.edit_message(view=self)
        await interaction.followup.send(
            embed=make_embed(
                "CLOSING TICKET",
                "Generating transcript archive and deleting channel in 5 seconds...",
                COLOR_CRIMSON,
            )
        )

        # Build clean text transcript
        lines = [
            f"=== {BOT_IDENTITY} — TICKET TRANSCRIPT ===",
            f"Channel: #{interaction.channel.name} ({interaction.channel.id})",
            f"Category: {ticket_data['category'] if ticket_data else 'Unknown'}",
            f"Closed By: {interaction.user} ({interaction.user.id})",
            f"Closed At (UTC): {discord.utils.utcnow().strftime('%Y-%m-%d %H:%M:%S UTC')}",
            "=" * 56,
            "",
        ]
        async for msg in interaction.channel.history(limit=500, oldest_first=True):
            ts = msg.created_at.strftime("%Y-%m-%d %H:%M:%S")
            content = msg.content or ("[Embed / Attachment]" if msg.embeds or msg.attachments else "")
            lines.append(f"[{ts}] {msg.author}: {content}")

        transcript_text = "\\n".join(lines)
        filename = f"transcript-{interaction.channel.name}-{int(time.time())}.txt"
        local_file = TRANSCRIPTS_DIR / filename
        local_file.write_text(transcript_text, encoding="utf-8")

        log_channel = (
            find_text_channel(interaction.guild, CH_TICKET_LOGS)
            or find_text_channel(interaction.guild, CH_MOD_LOGS)
        )
        if log_channel:
            log_embed = make_embed(
                title="TICKET CLOSED & ARCHIVED",
                description=(
                    f"\`\`\`yaml\\n"
                    f"Channel:  #{interaction.channel.name}\\n"
                    f"Category: {ticket_data['category'] if ticket_data else 'Support'}\\n"
                    f"ClosedBy: {interaction.user}\\n"
                    f"\`\`\`"
                ),
                color=COLOR_ROYAL_BLUE,
            )
            file_buf = discord.File(io.BytesIO(transcript_text.encode("utf-8")), filename=filename)
            await log_channel.send(embed=log_embed, file=file_buf)

        await self.bot.db.close_ticket(interaction.channel.id)
        await asyncio.sleep(5)
        try:
            await interaction.channel.delete(reason=f"Ticket closed by {interaction.user}")
        except discord.Forbidden:
            pass


class TicketCategorySelect(discord.ui.Select):
    def __init__(self, bot: "KurganBot") -> None:
        self.bot = bot
        options = [
            discord.SelectOption(
                label="Join Kurgan 06",
                description="Apply for recruitment or onboarding assistance",
            ),
            discord.SelectOption(
                label="Diplomacy / Alliance",
                description="Inter-faction diplomacy, treaties, or High Command talks",
            ),
            discord.SelectOption(
                label="Report a Member",
                description="Confidential report sent directly to High Command",
            ),
            discord.SelectOption(
                label="General Support",
                description="Server inquiries, roles, or general faction help",
            ),
        ]
        super().__init__(
            placeholder="Select a KURGAN 06 support department...",
            min_values=1,
            max_values=1,
            options=options,
            custom_id="k06:ticket:select",
        )

    async def callback(self, interaction: discord.Interaction) -> None:
        if interaction.guild is None or not isinstance(interaction.user, discord.Member):
            return

        category_choice = self.values[0]
        guild = interaction.guild
        safe_user = re.sub(r"[^a-z0-9-]", "", interaction.user.name.lower())[:20] or str(interaction.user.id)
        channel_name = f"ticket-{safe_user}"

        existing = discord.utils.get(guild.text_channels, name=channel_name)
        if existing:
            await interaction.response.send_message(
                embed=make_embed(
                    "EXISTING TICKET OPEN",
                    f"You already have an active ticket at {existing.mention}.",
                    COLOR_CRIMSON,
                ),
                ephemeral=True,
            )
            return

        hc_role = find_role(guild, ROLE_HIGH_COMMAND)
        overwrites: dict[discord.abc.Snowflake, discord.PermissionOverwrite] = {
            guild.default_role: discord.PermissionOverwrite(view_channel=False),
            interaction.user: discord.PermissionOverwrite(
                view_channel=True, send_messages=True, read_message_history=True, attach_files=True
            ),
            guild.me: discord.PermissionOverwrite(
                view_channel=True, send_messages=True, manage_channels=True, read_message_history=True
            ),
        }
        if hc_role:
            overwrites[hc_role] = discord.PermissionOverwrite(
                view_channel=True, send_messages=True, read_message_history=True
            )

        ticket_cat = discord.utils.find(
            lambda c: c.name.lower() == CAT_TICKETS.lower(), guild.categories
        )
        channel = await guild.create_text_channel(
            name=channel_name,
            category=ticket_cat,
            overwrites=overwrites,
            reason=f"KURGAN 06 Ticket ({category_choice}) by {interaction.user}",
        )
        await self.bot.db.create_ticket(channel.id, guild.id, interaction.user.id, category_choice)

        welcome = make_embed(
            title=f"KURGAN 06 SUPPORT — {category_choice.upper()}",
            description=(
                f"Welcome {interaction.user.mention}. High Command has been notified.\\n"
                f"\`\`\`ini\\n"
                f"[ DEPARTMENT ]  {category_choice}\\n"
                f"[ OPENED BY  ]  {interaction.user}\\n"
                f"\`\`\`\\n"
                "Provide all relevant details, screenshots, or RP names below."
            ),
            color=COLOR_ROYAL_BLUE,
        )
        ping_str = f"{interaction.user.mention} {hc_role.mention if hc_role else ''}".strip()
        await channel.send(content=ping_str, embed=welcome, view=TicketCloseView(self.bot))

        await interaction.response.send_message(
            embed=make_embed("TICKET CREATED", f"Your private channel is ready: {channel.mention}", COLOR_ROYAL_BLUE),
            ephemeral=True,
        )


class TicketPanelView(discord.ui.View):
    def __init__(self, bot: "KurganBot") -> None:
        super().__init__(timeout=None)
        self.add_item(TicketCategorySelect(bot))


# =============================================================================
# BOT CLASS & LIFECYCLE (setup_hook + PERSISTENT VIEWS)
# =============================================================================

class KurganBot(commands.Bot):
    def __init__(self) -> None:
        intents = discord.Intents.default()
        intents.members = True
        intents.presences = True
        intents.message_content = True

        super().__init__(
            command_prefix=COMMAND_PREFIX,
            intents=intents,
            help_command=None,
        )
        self.db = Database(DB_PATH)
        self.start_time = discord.utils.utcnow()
        self.xp_cooldowns: dict[tuple[int, int], float] = {}
        self.spam_tracker: dict[tuple[int, int], deque[float]] = defaultdict(lambda: deque(maxlen=6))

    async def setup_hook(self) -> None:
        # 1. Initialize SQLite schema
        await self.db.init()

        # 2. Register ALL persistent UI views so buttons & selects work across restarts
        self.add_view(VerificationPanelView(self))
        self.add_view(VerificationReviewView(self))
        self.add_view(WarRSVPView(self))
        self.add_view(TicketPanelView(self))
        self.add_view(TicketCloseView(self))

        # 3. Public Bot Global Slash Command Sync (works across every invited server — no GUILD_ID needed)
        synced = await self.tree.sync()
        print(f"[{BOT_IDENTITY}] Public Bot global sync complete: {len(synced)} slash commands active across all servers.")

    async def log_moderation(
        self,
        guild: discord.Guild,
        action: str,
        moderator: discord.abc.User,
        target_label: str,
        reason: str,
        extra: str = "",
    ) -> int:
        case_id = await self.db.create_mod_case(
            guild.id, action, moderator.id, target_label, reason
        )
        log_ch = find_text_channel(guild, CH_MOD_LOGS)
        if log_ch:
            embed = make_embed(
                title=f"MODERATION CASE #{case_id:04d} — {action.upper()}",
                description=(
                    f"\`\`\`ini\\n"
                    f"[ CASE ID   ]  #{case_id:04d}\\n"
                    f"[ ACTION    ]  {action}\\n"
                    f"[ MODERATOR ]  {moderator} ({moderator.id})\\n"
                    f"[ TARGET    ]  {target_label}\\n"
                    f"[ REASON    ]  {reason}\\n"
                    f"\`\`\`"
                ),
                color=COLOR_CRIMSON,
            )
            if extra:
                embed.add_field(name="Additional Details", value=extra, inline=False)
            await log_ch.send(embed=embed)
        return case_id


bot = KurganBot()


# =============================================================================
# GLOBAL ERROR HANDLING (@bot.tree.error)
# =============================================================================

@bot.tree.error
async def on_app_command_error(
    interaction: discord.Interaction, error: app_commands.AppCommandError
) -> None:
    if isinstance(error, app_commands.MissingPermissions):
        missing = ", ".join(error.missing_permissions)
        msg = f"You lack the required Discord permissions: \`{missing}\`."
    elif isinstance(error, app_commands.BotMissingPermissions):
        missing = ", ".join(error.missing_permissions)
        msg = f"Bot lacks required permissions: \`{missing}\`."
    elif isinstance(error, app_commands.CommandOnCooldown):
        msg = f"Command on cooldown. Retry in **{error.retry_after:.1f}s**."
    elif isinstance(error, app_commands.CheckFailure):
        msg = str(error) or "You do not have permission to run this command."
    elif isinstance(error, app_commands.TransformerError):
        msg = f"Invalid argument provided: \`{error.value}\`."
    else:
        msg = f"Unexpected error: \`{error}\`"

    embed = make_embed(
        title="COMMAND ERROR",
        description=f"\`\`\`fix\\n{msg}\\n\`\`\`",
        color=COLOR_CRIMSON,
    )
    if interaction.response.is_done():
        await interaction.followup.send(embed=embed, ephemeral=True)
    else:
        await interaction.response.send_message(embed=embed, ephemeral=True)


# =============================================================================
# EVENTS: READY, ANTI-INVITE / ANTI-SPAM, PASSIVE XP LEVELING
# =============================================================================

@bot.event
async def on_ready() -> None:
    assert bot.user is not None
    await bot.change_presence(
        status=discord.Status.online,
        activity=discord.Activity(
            type=discord.ActivityType.watching,
            name="KURGAN 06 | /roster",
        ),
    )
    print(f"[{BOT_IDENTITY}] Logged in as {bot.user} (ID: {bot.user.id})")


@bot.event
async def on_message(message: discord.Message) -> None:
    if message.author.bot or message.guild is None or not isinstance(message.author, discord.Member):
        return

    guild = message.guild
    member = message.author
    is_staff = is_high_command(member) or member.guild_permissions.manage_messages

    # 1. Anti-Invite Filter
    if ANTI_INVITE_ENABLED and not is_staff and INVITE_REGEX.search(message.content):
        try:
            await message.delete()
        except discord.Forbidden:
            pass
        warn = make_embed(
            title="UNAUTHORIZED INVITE REMOVED",
            description=f"{member.mention}, posting external Discord invite links is prohibited in KURGAN 06.",
            color=COLOR_CRIMSON,
        )
        await message.channel.send(embed=warn, delete_after=8)
        await bot.log_moderation(
            guild,
            action="Auto-Mod (Anti-Invite)",
            moderator=guild.me,
            target_label=f"{member} ({member.id})",
            reason=f"Unauthorized invite link in #{message.channel.name}",
        )
        return

    # 2. Anti-Spam Burst Limiter (5 messages within 5 seconds)
    if ANTI_SPAM_ENABLED and not is_staff:
        now = time.monotonic()
        bucket = bot.spam_tracker[(guild.id, member.id)]
        bucket.append(now)
        if len(bucket) >= 5 and (now - bucket[0]) <= 5.0:
            bucket.clear()
            try:
                await message.delete()
                await member.timeout(
                    datetime.timedelta(minutes=2),
                    reason="KURGAN 06 Anti-Spam Filter (rapid message burst)",
                )
            except discord.Forbidden:
                pass
            await bot.log_moderation(
                guild,
                action="Auto-Mod (Anti-Spam)",
                moderator=guild.me,
                target_label=f"{member} ({member.id})",
                reason=f"Triggered rapid burst spam filter in #{message.channel.name} (2m timeout)",
            )
            return

    # 3. Passive Activity XP System (with cooldown)
    now_ts = time.monotonic()
    key = (guild.id, member.id)
    last_xp = bot.xp_cooldowns.get(key, 0.0)
    if (now_ts - last_xp) >= XP_COOLDOWN_SECONDS:
        bot.xp_cooldowns[key] = now_ts
        gain = random.randint(XP_MIN_GAIN, XP_MAX_GAIN)
        _xp, new_level, leveled_up = await bot.db.add_xp(guild.id, member.id, gain)
        if leveled_up:
            unlocked_role_msg = ""
            if new_level in MILESTONE_ROLES:
                role_name = MILESTONE_ROLES[new_level]
                milestone_role = find_role(guild, role_name)
                if milestone_role and milestone_role not in member.roles:
                    try:
                        await member.add_roles(milestone_role, reason=f"Reached Level {new_level}")
                        unlocked_role_msg = f"\\n**Milestone Unlocked:** {milestone_role.mention}"
                    except discord.Forbidden:
                        pass
            lvl_embed = make_embed(
                title="ACTIVITY LEVEL UP",
                description=(
                    f"{member.mention} advanced to **Level {new_level}** in KURGAN 06!{unlocked_role_msg}"
                ),
                color=COLOR_GOLD,
            )
            try:
                await message.channel.send(embed=lvl_embed, delete_after=15)
            except discord.Forbidden:
                pass

    await bot.process_commands(message)


# =============================================================================
# MODULE 1 COMMAND: /setup_verify
# =============================================================================

@bot.tree.command(
    name="setup_verify",
    description="Post the official KURGAN 06 verification panel with a persistent Verify & Join button.",
)
@high_command_only()
async def setup_verify(interaction: discord.Interaction) -> None:
    embed = make_embed(
        title="KURGAN 06 — OFFICIAL FACTION VERIFICATION",
        description=(
            "Welcome to **KURGAN 06**. Complete the official onboarding form below to receive your "
            f"\`{NICKNAME_PREFIX}\` tag, server roles, and High Command clearance.\\n\\n"
            "\`\`\`yaml\\n"
            "Step 1: Click 'Verify & Join' below\\n"
            "Step 2: Submit your RP Name, In-Game ID/Level, and Recruiter\\n"
            "Step 3: High Command reviews your application in #verification-logs\\n"
            "\`\`\`"
        ),
        color=COLOR_ROYAL_BLUE,
    )
    assert isinstance(interaction.channel, discord.abc.Messageable)
    await interaction.channel.send(embed=embed, view=VerificationPanelView(bot))
    await interaction.response.send_message(
        embed=make_embed("PANEL DEPLOYED", "Verification panel posted with persistent button.", COLOR_ROYAL_BLUE),
        ephemeral=True,
    )


# =============================================================================
# MODULE 2 COMMANDS: /kurgan GROUP (roster, war_announce, strike, promote, demote)
# =============================================================================

kurgan_group = app_commands.Group(
    name="kurgan",
    description="KURGAN 06 Faction Management, Roster, War Operations & Hierarchy Commands.",
)


async def build_roster_embed(guild: discord.Guild) -> discord.Embed:
    embed = make_embed(
        title="KURGAN 06 — ACTIVE FACTION ROSTER",
        description=f"\`\`\`fix\\nOFFICIAL CHAIN OF COMMAND • {guild.name.upper()}\\n\`\`\`",
        color=COLOR_GOLD,
    )
    total_tracked = 0
    seen_ids: set[int] = set()

    for rank_name in RANK_HIERARCHY:
        role = find_role(guild, rank_name)
        if role:
            members = [m for m in role.members if not m.bot and m.id not in seen_ids]
            for m in members:
                seen_ids.add(m.id)
            total_tracked += len(members)
            lines = "\\n".join(f"• {m.display_name} ({m.mention})" for m in members[:20])
            if len(members) > 20:
                lines += f"\\n...and {len(members) - 20} more"
            value = lines if lines else "*No active personnel*"
        else:
            value = f"*Role \`@{rank_name}\` not configured*"
        embed.add_field(name=f"{rank_name} ({len(role.members) if role else 0})", value=value[:1024], inline=False)

    embed.add_field(
        name="Faction Headcount",
        value=f"\`\`\`ini\\n[ TOTAL ACTIVE OPERATIVES ]  {total_tracked}\\n\`\`\`",
        inline=False,
    )
    return embed


@kurgan_group.command(name="roster", description="Display the live KURGAN 06 hierarchy grouped by Discord roles.")
async def kurgan_roster(interaction: discord.Interaction) -> None:
    if interaction.guild is None:
        return
    embed = await build_roster_embed(interaction.guild)
    await interaction.response.send_message(embed=embed)


@bot.hybrid_command(name="roster", description="Display the active KURGAN 06 faction hierarchy.")
async def hybrid_roster(ctx: commands.Context) -> None:
    if ctx.guild is None:
        return
    embed = await build_roster_embed(ctx.guild)
    await ctx.send(embed=embed)


@kurgan_group.command(
    name="war_announce",
    description="High Command: Broadcast a Crimson war/operation alert with persistent RSVP buttons.",
)
@high_command_only()
@app_commands.describe(
    event_type="Operation classification",
    time_str="Scheduled operation time (e.g. 21:00 EST / In 15 mins)",
    location="Staging area or turf zone",
    notes="Loadout, radio frequency, or tactical notes",
    ping_target="Who to ping for this deployment",
)
async def war_announce(
    interaction: discord.Interaction,
    event_type: Literal["Convoy", "Graffiti War", "Turf", "Meeting"],
    time_str: str,
    location: str,
    notes: str,
    ping_target: Literal["@Faction", "@everyone"] = "@Faction",
) -> None:
    if interaction.guild is None or not isinstance(interaction.channel, discord.TextChannel):
        return

    if ping_target == "@everyone":
        mention_str = "@everyone"
    else:
        faction_role = find_role(interaction.guild, ROLE_FACTION)
        mention_str = faction_role.mention if faction_role else "@everyone"

    embed = make_embed(
        title=f"WAR OPERATION ALERT — {event_type.upper()}",
        description=(
            f"\`\`\`fix\\n"
            f"PRIORITY DEPLOYMENT ISSUED BY {interaction.user.display_name.upper()}\\n"
            f"\`\`\`"
        ),
        color=COLOR_CRIMSON,
    )
    embed.add_field(name="Operation Type", value=f"**{event_type}**", inline=True)
    embed.add_field(name="Deployment Time", value=f"**{time_str}**", inline=True)
    embed.add_field(name="Rally Location", value=f"**{location}**", inline=True)
    embed.add_field(
        name="Tactical Briefing",
        value=f"\`\`\`yaml\\n{notes}\\n\`\`\`",
        inline=False,
    )
    embed.add_field(name="I'm Ready (0)", value="None yet", inline=True)
    embed.add_field(name="Can't Join (0)", value="None yet", inline=True)

    msg = await interaction.channel.send(
        content=mention_str,
        embed=embed,
        view=WarRSVPView(bot),
        allowed_mentions=discord.AllowedMentions(everyone=True, roles=True),
    )
    await bot.db.save_war_event(
        msg.id, interaction.guild.id, interaction.channel.id,
        event_type, time_str, location, notes, interaction.user.id,
    )
    await interaction.response.send_message(
        embed=make_embed("OPERATION BROADCAST SENT", f"RSVP tracker active in {interaction.channel.mention}.", COLOR_CRIMSON),
        ephemeral=True,
    )


@kurgan_group.command(
    name="strike",
    description="High Command: Issue or remove a faction strike (auto-alerts at threshold).",
)
@high_command_only()
@app_commands.describe(
    user="Target faction member",
    action="Add or Remove an active strike",
    reason="Reason for strike update",
)
async def kurgan_strike(
    interaction: discord.Interaction,
    user: discord.Member,
    action: Literal["Add", "Remove"],
    reason: str,
) -> None:
    if interaction.guild is None:
        return

    total_strikes = await bot.db.modify_strike(
        interaction.guild.id, user.id, interaction.user.id, action, reason
    )
    embed = make_embed(
        title=f"FACTION STRIKE {'ISSUED' if action == 'Add' else 'REMOVED'}",
        description=(
            f"\`\`\`ini\\n"
            f"[ OPERATIVE ]  {user.display_name} ({user.id})\\n"
            f"[ ACTION    ]  {action.upper()} STRIKE\\n"
            f"[ TOTAL     ]  {total_strikes} / {STRIKE_ALERT_THRESHOLD}\\n"
            f"[ REASON    ]  {reason}\\n"
            f"\`\`\`"
        ),
        color=COLOR_CRIMSON if action == "Add" else COLOR_ROYAL_BLUE,
    )
    await interaction.response.send_message(embed=embed)

    await bot.log_moderation(
        interaction.guild,
        action=f"Faction Strike ({action})",
        moderator=interaction.user,
        target_label=f"{user} ({user.id})",
        reason=reason,
        extra=f"Active Strikes: **{total_strikes} / {STRIKE_ALERT_THRESHOLD}**",
    )

    # Auto-alert High Command when threshold (3 strikes) is reached
    if action == "Add" and total_strikes >= STRIKE_ALERT_THRESHOLD:
        hc_role = find_role(interaction.guild, ROLE_HIGH_COMMAND)
        alert_embed = make_embed(
            title="HIGH COMMAND ESCALATION — 3 STRIKE LIMIT REACHED",
            description=(
                f"{user.mention} has reached **{total_strikes} active strikes**.\\n"
                "\`\`\`fix\\nIMMEDIATE DISCIPLINARY REVIEW / BLOOD-OUT RECOMMENDED\\n\`\`\`"
            ),
            color=COLOR_CRIMSON,
        )
        log_ch = find_text_channel(interaction.guild, CH_MOD_LOGS)
        if log_ch:
            await log_ch.send(
                content=hc_role.mention if hc_role else "@High Command",
                embed=alert_embed,
            )


async def _change_rank(
    interaction: discord.Interaction, member: discord.Member, direction: Literal["promote", "demote"], reason: str
) -> None:
    if interaction.guild is None:
        return

    current_idx: Optional[int] = None
    member_roles_lower = {r.name.lower(): r for r in member.roles}
    for idx, rank_name in enumerate(RANK_HIERARCHY):
        if rank_name.lower() in member_roles_lower:
            current_idx = idx
            break

    if current_idx is None:
        new_idx = len(RANK_HIERARCHY) - 1 if direction == "promote" else len(RANK_HIERARCHY) - 1
    else:
        new_idx = current_idx - 1 if direction == "promote" else current_idx + 1

    if new_idx < 0 or new_idx >= len(RANK_HIERARCHY):
        bound_msg = "already holds the highest rank." if direction == "promote" else "already holds the lowest rank."
        await interaction.response.send_message(
            embed=make_embed("RANK BOUNDARY REACHED", f"{member.mention} {bound_msg}", COLOR_CRIMSON),
            ephemeral=True,
        )
        return

    old_rank_name = RANK_HIERARCHY[current_idx] if current_idx is not None else "Unranked"
    new_rank_name = RANK_HIERARCHY[new_idx]

    old_role = find_role(interaction.guild, old_rank_name) if current_idx is not None else None
    new_role = find_role(interaction.guild, new_rank_name)
    if new_role is None:
        await interaction.response.send_message(
            embed=make_embed("MISSING ROLE", f"Server role \`@{new_rank_name}\` does not exist.", COLOR_CRIMSON),
            ephemeral=True,
        )
        return

    if old_role and old_role in member.roles:
        await member.remove_roles(old_role, reason=f"{direction.title()} by {interaction.user}: {reason}")
    await member.add_roles(new_role, reason=f"{direction.title()} by {interaction.user}: {reason}")

    embed = make_embed(
        title=f"OPERATIVE {'PROMOTED' if direction == 'promote' else 'DEMOTED'}",
        description=(
            f"\`\`\`ini\\n"
            f"[ OPERATIVE ]  {member.display_name}\\n"
            f"[ PREVIOUS  ]  {old_rank_name}\\n"
            f"[ NEW RANK  ]  {new_rank_name}\\n"
            f"[ AUTHORIZED]  {interaction.user.display_name}\\n"
            f"[ REASON    ]  {reason}\\n"
            f"\`\`\`"
        ),
        color=COLOR_GOLD if direction == "promote" else COLOR_CRIMSON,
    )
    await interaction.response.send_message(embed=embed)

    rank_log_ch = find_text_channel(interaction.guild, CH_RANK_LOGS)
    if rank_log_ch:
        await rank_log_ch.send(embed=embed)


@kurgan_group.command(name="promote", description="High Command: Promote a member up one tier in KURGAN 06.")
@high_command_only()
async def kurgan_promote(
    interaction: discord.Interaction, member: discord.Member, reason: str = "Merit & Loyalty"
) -> None:
    await _change_rank(interaction, member, "promote", reason)


@kurgan_group.command(name="demote", description="High Command: Demote a member down one tier in KURGAN 06.")
@high_command_only()
async def kurgan_demote(
    interaction: discord.Interaction, member: discord.Member, reason: str = "Command Decision"
) -> None:
    await _change_rank(interaction, member, "demote", reason)


bot.tree.add_command(kurgan_group)


# =============================================================================
# MODULE 3 COMMAND: /setup_tickets
# =============================================================================

@bot.tree.command(
    name="setup_tickets",
    description="Post the official KURGAN 06 Support & Ticket Panel with persistent dropdown menu.",
)
@high_command_only()
async def setup_tickets(interaction: discord.Interaction) -> None:
    embed = make_embed(
        title="KURGAN 06 — OFFICIAL SUPPORT & TICKET DESK",
        description=(
            "Select a department below to open a private, encrypted ticket channel with **High Command**.\\n\\n"
            "\`\`\`yaml\\n"
            "• Join Kurgan 06       : Recruitment & onboarding inquiries\\n"
            "• Diplomacy / Alliance : External faction leadership talks\\n"
            "• Report a Member      : Confidential internal reports\\n"
            "• General Support      : Roles, questions, and assistance\\n"
            "\`\`\`"
        ),
        color=COLOR_ROYAL_BLUE,
    )
    assert isinstance(interaction.channel, discord.abc.Messageable)
    await interaction.channel.send(embed=embed, view=TicketPanelView(bot))
    await interaction.response.send_message(
        embed=make_embed("TICKET PANEL DEPLOYED", "Support dropdown panel is live.", COLOR_ROYAL_BLUE),
        ephemeral=True,
    )


# =============================================================================
# MODULE 4 COMMANDS: /mod GROUP (kick, ban, unban, timeout, clear, lock, unlock)
# =============================================================================

mod_group = app_commands.Group(
    name="mod",
    description="KURGAN 06 Moderation & Server Security Suite.",
)


@mod_group.command(name="kick", description="Kick a member and log a moderation case.")
@app_commands.checks.has_permissions(kick_members=True)
async def mod_kick(
    interaction: discord.Interaction, member: discord.Member, reason: str = "No reason provided"
) -> None:
    assert interaction.guild is not None
    await member.kick(reason=f"{interaction.user}: {reason}")
    case_id = await bot.log_moderation(
        interaction.guild, "Kick", interaction.user, f"{member} ({member.id})", reason
    )
    await interaction.response.send_message(
        embed=make_embed(f"MEMBER KICKED — CASE #{case_id:04d}", f"**{member}** was kicked.\\n**Reason:** {reason}", COLOR_CRIMSON)
    )


@mod_group.command(name="ban", description="Ban a member and log a moderation case.")
@app_commands.checks.has_permissions(ban_members=True)
async def mod_ban(
    interaction: discord.Interaction, member: discord.Member, reason: str = "No reason provided"
) -> None:
    assert interaction.guild is not None
    await member.ban(reason=f"{interaction.user}: {reason}")
    case_id = await bot.log_moderation(
        interaction.guild, "Ban", interaction.user, f"{member} ({member.id})", reason
    )
    await interaction.response.send_message(
        embed=make_embed(f"MEMBER BANNED — CASE #{case_id:04d}", f"**{member}** was banned.\\n**Reason:** {reason}", COLOR_CRIMSON)
    )


@mod_group.command(name="unban", description="Unban a user by their numeric Discord User ID.")
@app_commands.checks.has_permissions(ban_members=True)
async def mod_unban(
    interaction: discord.Interaction, user_id: str, reason: str = "Ban lifted"
) -> None:
    assert interaction.guild is not None
    if not user_id.isdigit():
        await interaction.response.send_message(
            embed=make_embed("INVALID USER ID", "Please provide a valid numeric Discord User ID.", COLOR_CRIMSON),
            ephemeral=True,
        )
        return
    user_obj = discord.Object(id=int(user_id))
    await interaction.guild.unban(user_obj, reason=f"{interaction.user}: {reason}")
    case_id = await bot.log_moderation(
        interaction.guild, "Unban", interaction.user, f"User ID {user_id}", reason
    )
    await interaction.response.send_message(
        embed=make_embed(f"USER UNBANNED — CASE #{case_id:04d}", f"User ID \`{user_id}\` has been unbanned.", COLOR_ROYAL_BLUE)
    )


@mod_group.command(name="timeout", description="Timeout a member for a specified duration in minutes.")
@app_commands.checks.has_permissions(moderate_members=True)
async def mod_timeout(
    interaction: discord.Interaction,
    member: discord.Member,
    duration_minutes: app_commands.Range[int, 1, 40320],
    reason: str = "No reason provided",
) -> None:
    assert interaction.guild is not None
    until = discord.utils.utcnow() + datetime.timedelta(minutes=duration_minutes)
    await member.timeout(until, reason=f"{interaction.user}: {reason}")
    case_id = await bot.log_moderation(
        interaction.guild,
        "Timeout",
        interaction.user,
        f"{member} ({member.id})",
        reason,
        extra=f"Duration: **{duration_minutes} minutes**",
    )
    await interaction.response.send_message(
        embed=make_embed(
            f"MEMBER TIMED OUT — CASE #{case_id:04d}",
            f"**{member}** timed out for **{duration_minutes}m**.\\n**Reason:** {reason}",
            COLOR_CRIMSON,
        )
    )


@mod_group.command(name="clear", description="Purge between 1 and 100 recent messages in this channel.")
@app_commands.checks.has_permissions(manage_messages=True)
async def mod_clear(
    interaction: discord.Interaction,
    amount: app_commands.Range[int, 1, 100],
    reason: str = "Channel cleanup",
) -> None:
    if interaction.guild is None or not isinstance(interaction.channel, discord.TextChannel):
        return
    await interaction.response.defer(ephemeral=True)
    deleted = await interaction.channel.purge(limit=amount)
    case_id = await bot.log_moderation(
        interaction.guild,
        "Clear / Purge",
        interaction.user,
        f"#{interaction.channel.name} ({len(deleted)} msgs)",
        reason,
    )
    await interaction.followup.send(
        embed=make_embed(
            f"MESSAGES PURGED — CASE #{case_id:04d}",
            f"Removed **{len(deleted)}** messages from {interaction.channel.mention}.",
            COLOR_CRIMSON,
        ),
        ephemeral=True,
    )


@mod_group.command(name="lock", description="Lock the current channel so @everyone cannot send messages.")
@app_commands.checks.has_permissions(manage_channels=True)
async def mod_lock(interaction: discord.Interaction, reason: str = "Channel lockdown") -> None:
    if interaction.guild is None or not isinstance(interaction.channel, discord.TextChannel):
        return
    overwrite = interaction.channel.overwrites_for(interaction.guild.default_role)
    overwrite.send_messages = False
    await interaction.channel.set_permissions(interaction.guild.default_role, overwrite=overwrite)
    case_id = await bot.log_moderation(
        interaction.guild, "Channel Lock", interaction.user, f"#{interaction.channel.name}", reason
    )
    await interaction.response.send_message(
        embed=make_embed(
            f"CHANNEL LOCKED — CASE #{case_id:04d}",
            f"This channel has been locked by {interaction.user.mention}.\\n**Reason:** {reason}",
            COLOR_CRIMSON,
        )
    )


@mod_group.command(name="unlock", description="Unlock the current channel for @everyone.")
@app_commands.checks.has_permissions(manage_channels=True)
async def mod_unlock(interaction: discord.Interaction, reason: str = "Lockdown lifted") -> None:
    if interaction.guild is None or not isinstance(interaction.channel, discord.TextChannel):
        return
    overwrite = interaction.channel.overwrites_for(interaction.guild.default_role)
    overwrite.send_messages = None
    await interaction.channel.set_permissions(interaction.guild.default_role, overwrite=overwrite)
    case_id = await bot.log_moderation(
        interaction.guild, "Channel Unlock", interaction.user, f"#{interaction.channel.name}", reason
    )
    await interaction.response.send_message(
        embed=make_embed(
            f"CHANNEL UNLOCKED — CASE #{case_id:04d}",
            f"Channel permissions restored by {interaction.user.mention}.\\n**Reason:** {reason}",
            COLOR_ROYAL_BLUE,
        )
    )


bot.tree.add_command(mod_group)


# =============================================================================
# MODULE 5 COMMANDS: LEVELING & UTILITY (/rank, /leaderboard, /serverinfo, /botinfo, /embed)
# =============================================================================

@bot.hybrid_command(name="rank", description="Display your current Level, XP progress bar, and Faction Rank.")
async def cmd_rank(ctx: commands.Context, member: Optional[discord.Member] = None) -> None:
    if ctx.guild is None:
        return
    target = member or (ctx.author if isinstance(ctx.author, discord.Member) else None)
    if target is None:
        return

    xp, level, messages = await bot.db.get_user_xp(ctx.guild.id, target.id)
    needed = xp_for_level(level)
    bar = render_progress_bar(xp, needed)
    faction_rank = get_member_faction_rank(target)

    embed = make_embed(
        title=f"OPERATIVE PROFILE — {target.display_name}",
        description=(
            f"\`\`\`ini\\n"
            f"[ FACTION RANK ]  {faction_rank}\\n"
            f"[ LEVEL        ]  {level}\\n"
            f"[ XP PROGRESS  ]  {xp} / {needed} XP\\n"
            f"[ MESSAGES     ]  {messages}\\n"
            f"\`\`\`\\n"
            f"**Progress:** \`{bar}\`"
        ),
        color=COLOR_GOLD,
    )
    embed.set_thumbnail(url=target.display_avatar.url)
    await ctx.send(embed=embed)


@bot.hybrid_command(name="leaderboard", description="Show the Top 10 most active operatives in KURGAN 06.")
async def cmd_leaderboard(ctx: commands.Context) -> None:
    if ctx.guild is None:
        return
    top_rows = await bot.db.get_leaderboard(ctx.guild.id, limit=10)
    if not top_rows:
        await ctx.send(
            embed=make_embed(
                "KURGAN 06 LEADERBOARD",
                "No activity recorded yet. Start chatting to earn XP!",
                COLOR_GOLD,
            )
        )
        return

    lines: list[str] = []
    for pos, (uid, level, xp, messages) in enumerate(top_rows, start=1):
        m = ctx.guild.get_member(uid)
        name = m.display_name if m else f"User {uid}"
        lines.append(f"{pos:02d}. {name:<20} | LVL {level:<3} | {xp:>5} XP | {messages} msgs")

    embed = make_embed(
        title="KURGAN 06 — TOP 10 ACTIVITY LEADERBOARD",
        description="\`\`\`fix\\n" + "\\n".join(lines) + "\\n\`\`\`",
        color=COLOR_GOLD,
    )
    await ctx.send(embed=embed)


@bot.hybrid_command(name="serverinfo", description="Display official KURGAN 06 Discord server statistics.")
async def cmd_serverinfo(ctx: commands.Context) -> None:
    if ctx.guild is None:
        return
    g = ctx.guild
    humans = sum(1 for m in g.members if not m.bot)
    bots = sum(1 for m in g.members if m.bot)

    embed = make_embed(
        title=f"SERVER DOSSIER — {g.name}",
        description=(
            f"\`\`\`yaml\\n"
            f"Server ID:   {g.id}\\n"
            f"Owner:       {g.owner}\\n"
            f"Members:     {g.member_count} ({humans} Humans / {bots} Bots)\\n"
            f"Channels:    {len(g.text_channels)} Text / {len(g.voice_channels)} Voice\\n"
            f"Roles:       {len(g.roles)}\\n"
            f"Boost Tier:  Level {g.premium_tier} ({g.premium_subscription_count} Boosts)\\n"
            f"Created:     {g.created_at.strftime('%Y-%m-%d')}\\n"
            f"\`\`\`"
        ),
        color=COLOR_ROYAL_BLUE,
    )
    if g.icon:
        embed.set_thumbnail(url=g.icon.url)
    await ctx.send(embed=embed)


@bot.hybrid_command(name="botinfo", description="Display KURGAN 06 | OFFICIAL BOT system diagnostics.")
async def cmd_botinfo(ctx: commands.Context) -> None:
    uptime = discord.utils.utcnow() - bot.start_time
    hours, rem = divmod(int(uptime.total_seconds()), 3600)
    minutes, seconds = divmod(rem, 60)

    embed = make_embed(
        title=BOT_IDENTITY,
        description=(
            f"\`\`\`ini\\n"
            f"[ LATENCY     ]  {round(bot.latency * 1000)} ms\\n"
            f"[ UPTIME      ]  {hours}h {minutes}m {seconds}s\\n"
            f"[ PYTHON      ]  {platform.python_version()}\\n"
            f"[ DISCORD.PY  ]  {discord.__version__}\\n"
            f"[ DATABASE    ]  SQLite (aiosqlite: {DB_PATH})\\n"
            f"\`\`\`"
        ),
        color=COLOR_ROYAL_BLUE,
    )
    await ctx.send(embed=embed)


@bot.tree.command(name="embed", description="Admin Utility: Send a custom-titled, colored embed to any channel.")
@high_command_only()
@app_commands.describe(
    channel="Target text channel",
    title="Embed headline",
    message="Embed body content (supports Markdown)",
    color="Preset KURGAN 06 palette color",
)
async def cmd_embed(
    interaction: discord.Interaction,
    channel: discord.TextChannel,
    title: str,
    message: str,
    color: Literal["Crimson (0xDC143C)", "Royal Blue (0x1E90FF)", "Metallic Gold (0xFFD700)"] = "Royal Blue (0x1E90FF)",
) -> None:
    palette = {
        "Crimson (0xDC143C)": COLOR_CRIMSON,
        "Royal Blue (0x1E90FF)": COLOR_ROYAL_BLUE,
        "Metallic Gold (0xFFD700)": COLOR_GOLD,
    }
    custom = make_embed(title=title, description=message, color=palette[color])
    await channel.send(embed=custom)
    await interaction.response.send_message(
        embed=make_embed("EMBED SENT", f"Custom embed delivered to {channel.mention}.", COLOR_ROYAL_BLUE),
        ephemeral=True,
    )


@bot.tree.command(
    name="setup_channels",
    description="Public Bot Utility: Auto-create missing KURGAN 06 log channels in this server.",
)
@high_command_only()
async def cmd_setup_channels(interaction: discord.Interaction) -> None:
    if interaction.guild is None:
        return
    created: list[str] = []
    existing: list[str] = []
    hc_role = find_role(interaction.guild, ROLE_HIGH_COMMAND)
    overwrites: dict[discord.abc.Snowflake, discord.PermissionOverwrite] = {
        interaction.guild.default_role: discord.PermissionOverwrite(view_channel=False),
        interaction.guild.me: discord.PermissionOverwrite(view_channel=True, send_messages=True),
    }
    if hc_role:
        overwrites[hc_role] = discord.PermissionOverwrite(view_channel=True, send_messages=True)

    for ch_name in (CH_VERIFY_LOGS, CH_RANK_LOGS, CH_MOD_LOGS, CH_TICKET_LOGS):
        ch = find_text_channel(interaction.guild, ch_name)
        if ch:
            existing.append(ch.mention)
        else:
            new_ch = await interaction.guild.create_text_channel(
                name=ch_name,
                overwrites=overwrites,
                reason="KURGAN 06 Public Bot Auto-Setup",
            )
            created.append(new_ch.mention)

    embed = make_embed(
        title="SERVER CHANNELS CONFIGURED",
        description=(
            f"**Created:** {', '.join(created) if created else 'None (all existed)'}\\n"
            f"**Already Present:** {', '.join(existing) if existing else 'None'}"
        ),
        color=COLOR_ROYAL_BLUE,
    )
    await interaction.response.send_message(embed=embed, ephemeral=True)


# =============================================================================
# BUILT-IN 24/7 HTTP KEEP-ALIVE HEALTH SERVER (ZERO EXTRA DEPENDENCIES)
# =============================================================================

async def _handle_health_client(
    reader: asyncio.StreamReader, writer: asyncio.StreamWriter
) -> None:
    """Respond 200 OK to Render/Koyeb/Railway/UptimeRobot 24/7 health pings."""
    try:
        await asyncio.wait_for(reader.read(1024), timeout=5.0)
        guilds_count = len(bot.guilds) if bot.is_ready() else 0
        body = (
            f"{BOT_IDENTITY} | Status: ONLINE | Servers: {guilds_count} | "
            f"Latency: {round(bot.latency * 1000) if bot.is_ready() else 0}ms\\n"
        ).encode("utf-8")
        response = (
            b"HTTP/1.1 200 OK\\r\\n"
            b"Content-Type: text/plain; charset=utf-8\\r\\n"
            b"Connection: close\\r\\n"
            + f"Content-Length: {len(body)}\\r\\n\\r\\n".encode("ascii")
            + body
        )
        writer.write(response)
        await writer.drain()
    except Exception:
        pass
    finally:
        writer.close()
        try:
            await writer.wait_closed()
        except Exception:
            pass


async def start_keep_alive_server() -> Optional[asyncio.AbstractServer]:
    if not KEEP_ALIVE_ENABLED:
        return None
    server = await asyncio.start_server(_handle_health_client, "0.0.0.0", KEEP_ALIVE_PORT)
    print(f"[{BOT_IDENTITY}] 24/7 Keep-Alive HTTP server listening on 0.0.0.0:{KEEP_ALIVE_PORT}")
    return server


# =============================================================================
# 24/7 RESILIENT ENTRYPOINT (AUTO-RECONNECT WITH EXPONENTIAL BACKOFF)
# =============================================================================

async def main() -> None:
    if not DISCORD_TOKEN:
        raise RuntimeError(
            "Missing DISCORD_TOKEN. Set DISCORD_TOKEN in your .env file or cloud host Secrets panel."
        )

    keep_alive = await start_keep_alive_server()
    backoff = 5
    try:
        while True:
            try:
                async with bot:
                    await bot.start(DISCORD_TOKEN)
                break
            except (discord.HTTPException, discord.GatewayNotFound, OSError) as exc:
                print(f"[{BOT_IDENTITY}] Connection interrupted ({exc}). Reconnecting in {backoff}s...")
                await asyncio.sleep(backoff)
                backoff = min(backoff * 2, 60)
    finally:
        if keep_alive is not None:
            keep_alive.close()
            await keep_alive.wait_closed()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        print(f"[{BOT_IDENTITY}] Shutdown cleanly.")
`;
}

export function generateModularPackage(config: BotConfig): GeneratedFile[] {
  const rankListPy = [
    config.roles.leader,
    config.roles.deputy,
    config.roles.highCommand,
    config.roles.captains,
    config.roles.soldiers,
    config.roles.recruits,
  ]
    .map((r) => `    ${pyStr(r)},`)
    .join('\n');

  const configPy = `"""Shared KURGAN 06 theme constants, configuration, and helper utilities."""
from __future__ import annotations
import os
from typing import Optional
import discord
from discord import app_commands
from dotenv import load_dotenv

load_dotenv()

DISCORD_TOKEN: str = os.getenv("DISCORD_TOKEN", "").strip()
DB_PATH: str = os.getenv("DB_PATH", ${pyStr(config.databasePath)}).strip() or "kurgan06.db"
KEEP_ALIVE_PORT: int = int(os.getenv("PORT", "${config.keepAlivePort}"))

BOT_IDENTITY: str = ${pyStr(config.botName)}
FOOTER_TEXT: str = ${pyStr(config.footerText)}
COMMAND_PREFIX: str = ${pyStr(config.commandPrefix)}
NICKNAME_PREFIX: str = ${pyStr(config.nicknamePrefix)}

COLOR_CRIMSON: int = 0xDC143C
COLOR_ROYAL_BLUE: int = 0x1E90FF
COLOR_GOLD: int = 0xFFD700

RANK_HIERARCHY: list[str] = [
${rankListPy}
]
ROLE_HIGH_COMMAND: str = ${pyStr(config.roles.highCommand)}
ROLE_LEADER: str = ${pyStr(config.roles.leader)}
ROLE_DEPUTY: str = ${pyStr(config.roles.deputy)}
ROLE_RECRUIT: str = ${pyStr(config.roles.recruits)}
ROLE_MEMBER: str = ${pyStr(config.roles.member)}
ROLE_FACTION: str = ${pyStr(config.roles.faction)}

CH_VERIFY_LOGS: str = ${pyStr(config.channels.verificationLogs)}
CH_RANK_LOGS: str = ${pyStr(config.channels.rankLogs)}
CH_MOD_LOGS: str = ${pyStr(config.channels.modLogs)}
CH_TICKET_LOGS: str = ${pyStr(config.channels.ticketLogs)}
CAT_TICKETS: str = ${pyStr(config.channels.ticketCategory)}

STRIKE_ALERT_THRESHOLD: int = ${config.strikeAlertThreshold}
XP_COOLDOWN_SECONDS: int = ${config.xpCooldownSeconds}


def make_embed(title: str, description: str = "", color: int = COLOR_ROYAL_BLUE) -> discord.Embed:
    embed = discord.Embed(
        title=title,
        description=description,
        color=color,
        timestamp=discord.utils.utcnow(),
    )
    embed.set_footer(text=FOOTER_TEXT)
    return embed


def is_high_command(member: discord.abc.User) -> bool:
    if not isinstance(member, discord.Member):
        return False
    if member.guild_permissions.administrator:
        return True
    allowed = {ROLE_LEADER.lower(), ROLE_DEPUTY.lower(), ROLE_HIGH_COMMAND.lower()}
    return any(r.name.lower() in allowed for r in member.roles)


def high_command_only():
    async def predicate(interaction: discord.Interaction) -> bool:
        if interaction.guild and is_high_command(interaction.user):
            return True
        raise app_commands.CheckFailure("High Command or Administrator permissions required.")
    return app_commands.check(predicate)
`;

  const mainLoaderPy = `"""
${config.botName} — Modular Cog Entrypoint
Load all 5 cogs cleanly and register persistent views inside setup_hook().
"""
from __future__ import annotations
import asyncio
import discord
from discord import app_commands
from discord.ext import commands
from config import BOT_IDENTITY, COLOR_CRIMSON, COMMAND_PREFIX, DISCORD_TOKEN, make_embed

COGS = [
    "cogs.verification",
    "cogs.faction",
    "cogs.tickets",
    "cogs.moderation",
    "cogs.leveling",
]


class KurganModularBot(commands.Bot):
    def __init__(self) -> None:
        intents = discord.Intents.default()
        intents.members = True
        intents.presences = True
        intents.message_content = True
        super().__init__(command_prefix=COMMAND_PREFIX, intents=intents, help_command=None)

    async def setup_hook(self) -> None:
        for ext in COGS:
            await self.load_extension(ext)
            print(f"[{BOT_IDENTITY}] Loaded extension: {ext}")

        # Public Bot Global Slash Command Sync (works across all invited servers)
        await self.tree.sync()


bot = KurganModularBot()


@bot.tree.error
async def on_tree_error(interaction: discord.Interaction, error: app_commands.AppCommandError) -> None:
    embed = make_embed("COMMAND ERROR", f"\`\`\`fix\\n{error}\\n\`\`\`", COLOR_CRIMSON)
    if interaction.response.is_done():
        await interaction.followup.send(embed=embed, ephemeral=True)
    else:
        await interaction.response.send_message(embed=embed, ephemeral=True)


async def main() -> None:
    if not DISCORD_TOKEN:
        raise RuntimeError("Missing DISCORD_TOKEN in .env")
    async with bot:
        await bot.start(DISCORD_TOKEN)


if __name__ == "__main__":
    asyncio.run(main())
`;

  return [
    {
      path: 'main.py',
      label: 'main.py',
      language: 'python',
      description: 'Public Bot all-in-one production file with global slash sync, 24/7 HTTP keep-alive server, and auto-reconnect.',
      content: generateSingleFileMainPy(config),
    },
    {
      path: 'requirements.txt',
      label: 'requirements.txt',
      language: 'text',
      description: 'Lightweight Python dependencies compatible with Render, Railway, Koyeb, Replit, VPS, and Android Pydroid 3.',
      content: generateRequirementsTxt(),
    },
    {
      path: '.env.example',
      label: '.env',
      language: 'env',
      description: 'Public Bot environment template (DISCORD_TOKEN + PORT only — no GUILD_ID required).',
      content: generateEnvTemplate(config),
    },
    {
      path: 'Dockerfile',
      label: 'Dockerfile',
      language: 'text',
      description: 'Zero-config 24/7 container image for Render, Koyeb, Railway, Fly.io, or Docker VPS.',
      content: generateDockerfile(config),
    },
    {
      path: 'Procfile',
      label: 'Procfile',
      language: 'text',
      description: 'Process entrypoint for PaaS cloud hosts running the bot + keep-alive health endpoint.',
      content: generateProcfile(),
    },
    {
      path: 'modular/config.py',
      label: 'config.py',
      language: 'python',
      description: 'Optional modular architecture shared constants, embed builder, and role permission guards.',
      content: configPy,
    },
  ];
}
