import {
  ActionRowBuilder,
  ActivityType,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  GatewayIntentBits,
  ModalBuilder,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ChatInputCommandInteraction,
  type Guild,
  type GuildMember,
  type TextChannel,
} from 'discord.js';
import { DEFAULT_BOT_CONFIG, type BotConfig } from '../bot/types.ts';
import { sanitizeSecretFromText } from './auth.ts';

export type HostConnectionState = 'offline' | 'connecting' | 'online' | 'error';

export interface HostEventEntry {
  id: number;
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
}

export interface BotHostSnapshot {
  status: HostConnectionState;
  botTag: string | null;
  botId: string | null;
  guildCount: number;
  pingMs: number;
  startedAt: string | null;
  lastError: string | null;
  events: HostEventEntry[];
}

const COLOR_CRIMSON = 0xdc143c;
const COLOR_ROYAL = 0x1e90ff;
const COLOR_GOLD = 0xffd700;

const INVITE_REGEX = /(?:https?:\/\/)?(?:www\.)?(?:discord\.(?:gg|io|me|li)|discord(?:app)?\.com\/invite)\/[A-Za-z0-9-]+/i;

function buildSlashCommandsPayload() {
  return [
    new SlashCommandBuilder()
      .setName('setup_channels')
      .setDescription('Auto-create missing KURGAN 06 log channels in this server.')
      .toJSON(),
    new SlashCommandBuilder()
      .setName('setup_verify')
      .setDescription('Post the official KURGAN 06 verification panel with Verify & Join button.')
      .toJSON(),
    new SlashCommandBuilder()
      .setName('setup_tickets')
      .setDescription('Post the official KURGAN 06 support & ticket desk dropdown panel.')
      .toJSON(),
    new SlashCommandBuilder()
      .setName('kurgan')
      .setDescription('KURGAN 06 Faction Management, Roster, War Operations & Strikes.')
      .addSubcommand((sub) =>
        sub.setName('roster').setDescription('Display the active KURGAN 06 hierarchy grouped by roles.')
      )
      .addSubcommand((sub) =>
        sub
          .setName('war_announce')
          .setDescription('Broadcast a Crimson war alert with RSVP tracker.')
          .addStringOption((opt) =>
            opt
              .setName('event_type')
              .setDescription('Operation type')
              .setRequired(true)
              .addChoices(
                { name: 'Convoy', value: 'Convoy' },
                { name: 'Graffiti War', value: 'Graffiti War' },
                { name: 'Turf', value: 'Turf' },
                { name: 'Meeting', value: 'Meeting' }
              )
          )
          .addStringOption((opt) => opt.setName('time').setDescription('Operation time').setRequired(true))
          .addStringOption((opt) => opt.setName('location').setDescription('Rally location').setRequired(true))
          .addStringOption((opt) => opt.setName('notes').setDescription('Tactical briefing').setRequired(true))
          .addStringOption((opt) =>
            opt
              .setName('ping')
              .setDescription('Who to ping')
              .addChoices({ name: '@Faction', value: '@Faction' }, { name: '@everyone', value: '@everyone' })
          )
      )
      .addSubcommand((sub) =>
        sub
          .setName('strike')
          .setDescription('Issue or remove a faction strike (auto-alerts at 3 strikes).')
          .addUserOption((opt) => opt.setName('user').setDescription('Target member').setRequired(true))
          .addStringOption((opt) =>
            opt
              .setName('action')
              .setDescription('Add or Remove')
              .setRequired(true)
              .addChoices({ name: 'Add', value: 'Add' }, { name: 'Remove', value: 'Remove' })
          )
          .addStringOption((opt) => opt.setName('reason').setDescription('Reason').setRequired(true))
      )
      .addSubcommand((sub) =>
        sub
          .setName('promote')
          .setDescription('Promote a member up one faction rank.')
          .addUserOption((opt) => opt.setName('member').setDescription('Target member').setRequired(true))
          .addStringOption((opt) => opt.setName('reason').setDescription('Reason'))
      )
      .addSubcommand((sub) =>
        sub
          .setName('demote')
          .setDescription('Demote a member down one faction rank.')
          .addUserOption((opt) => opt.setName('member').setDescription('Target member').setRequired(true))
          .addStringOption((opt) => opt.setName('reason').setDescription('Reason'))
      )
      .toJSON(),
    new SlashCommandBuilder()
      .setName('mod')
      .setDescription('KURGAN 06 Moderation & Server Security Commands.')
      .addSubcommand((sub) =>
        sub
          .setName('kick')
          .setDescription('Kick a member and log case.')
          .addUserOption((opt) => opt.setName('member').setDescription('Target').setRequired(true))
          .addStringOption((opt) => opt.setName('reason').setDescription('Reason'))
      )
      .addSubcommand((sub) =>
        sub
          .setName('ban')
          .setDescription('Ban a member and log case.')
          .addUserOption((opt) => opt.setName('member').setDescription('Target').setRequired(true))
          .addStringOption((opt) => opt.setName('reason').setDescription('Reason'))
      )
      .addSubcommand((sub) =>
        sub
          .setName('timeout')
          .setDescription('Timeout a member (minutes).')
          .addUserOption((opt) => opt.setName('member').setDescription('Target').setRequired(true))
          .addIntegerOption((opt) =>
            opt.setName('minutes').setDescription('Duration in minutes').setRequired(true).setMinValue(1).setMaxValue(40320)
          )
          .addStringOption((opt) => opt.setName('reason').setDescription('Reason'))
      )
      .addSubcommand((sub) =>
        sub
          .setName('clear')
          .setDescription('Purge 1–100 messages.')
          .addIntegerOption((opt) =>
            opt.setName('amount').setDescription('Messages to purge').setRequired(true).setMinValue(1).setMaxValue(100)
          )
      )
      .addSubcommand((sub) => sub.setName('lock').setDescription('Lock the current channel.'))
      .addSubcommand((sub) => sub.setName('unlock').setDescription('Unlock the current channel.'))
      .toJSON(),
    new SlashCommandBuilder()
      .setName('rank')
      .setDescription('Show your current Level, XP progress bar, and Faction Rank.')
      .addUserOption((opt) => opt.setName('member').setDescription('Optional member'))
      .toJSON(),
    new SlashCommandBuilder()
      .setName('leaderboard')
      .setDescription('Show the Top 10 most active operatives in this server.')
      .toJSON(),
    new SlashCommandBuilder()
      .setName('serverinfo')
      .setDescription('Display server statistics dossier.')
      .toJSON(),
    new SlashCommandBuilder()
      .setName('botinfo')
      .setDescription('Display KURGAN 06 | OFFICIAL BOT live diagnostics.')
      .toJSON(),
    new SlashCommandBuilder()
      .setName('embed')
      .setDescription('Send a custom-titled, colored embed to a channel.')
      .addChannelOption((opt) =>
        opt.setName('channel').setDescription('Target text channel').addChannelTypes(ChannelType.GuildText).setRequired(true)
      )
      .addStringOption((opt) => opt.setName('title').setDescription('Embed title').setRequired(true))
      .addStringOption((opt) => opt.setName('message').setDescription('Embed body').setRequired(true))
      .addStringOption((opt) =>
        opt
          .setName('color')
          .setDescription('Embed accent color')
          .addChoices(
            { name: 'Crimson (0xDC143C)', value: 'crimson' },
            { name: 'Royal Blue (0x1E90FF)', value: 'royal' },
            { name: 'Metallic Gold (0xFFD700)', value: 'gold' }
          )
      )
      .toJSON(),
  ];
}

export class LiveDiscordBotManager {
  private client: Client | null = null;
  private status: HostConnectionState = 'offline';
  private startedAt: string | null = null;
  private lastError: string | null = null;
  private events: HostEventEntry[] = [];
  private nextEventId = 1;
  private config: BotConfig = DEFAULT_BOT_CONFIG;

  // In-memory runtime stores scoped by guildId
  private strikes = new Map<string, number>();
  private xpStore = new Map<string, { xp: number; level: number; messages: number }>();
  private xpCooldowns = new Map<string, number>();
  private warRsvps = new Map<string, { ready: Set<string>; cantJoin: Set<string> }>();
  private modCaseCounter = new Map<string, number>();
  private activeTokenRef: string | null = null;

  private pushEvent(level: 'info' | 'warn' | 'error', rawMessage: string): void {
    const clean = sanitizeSecretFromText(rawMessage, this.activeTokenRef);
    this.events.unshift({
      id: this.nextEventId++,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC',
      level,
      message: clean,
    });
    if (this.events.length > 25) {
      this.events.length = 25;
    }
  }

  getSnapshot(): BotHostSnapshot {
    const ready = this.client?.isReady() ? this.client : null;
    return {
      status: this.status,
      botTag: ready?.user?.tag ?? null,
      botId: ready?.user?.id ?? null,
      guildCount: ready ? ready.guilds.cache.size : 0,
      pingMs: ready ? Math.max(0, Math.round(ready.ws.ping)) : 0,
      startedAt: this.startedAt,
      lastError: this.lastError,
      events: [...this.events],
    };
  }

  private makeEmbed(title: string, description: string, color: number): EmbedBuilder {
    return new EmbedBuilder()
      .setTitle(title)
      .setDescription(description)
      .setColor(color)
      .setTimestamp()
      .setFooter({ text: this.config.footerText });
  }

  private isHighCommand(member: GuildMember): boolean {
    if (member.permissions.has(PermissionFlagsBits.Administrator)) return true;
    const allowed = new Set([
      this.config.roles.leader.toLowerCase(),
      this.config.roles.deputy.toLowerCase(),
      this.config.roles.highCommand.toLowerCase(),
    ]);
    return member.roles.cache.some((r) => allowed.has(r.name.toLowerCase()));
  }

  private findTextChannel(guild: Guild, name: string): TextChannel | null {
    const clean = name.toLowerCase().replace(/^#/, '');
    const ch = guild.channels.cache.find(
      (c) => c.type === ChannelType.GuildText && c.name.toLowerCase() === clean
    );
    return (ch as TextChannel | undefined) ?? null;
  }

  private nextModCase(guildId: string): number {
    const next = (this.modCaseCounter.get(guildId) ?? 0) + 1;
    this.modCaseCounter.set(guildId, next);
    return next;
  }

  async host(
    token: string,
    configOverride?: Partial<BotConfig>,
    usePrivilegedIntents = true
  ): Promise<BotHostSnapshot> {
    if (this.status === 'connecting' && usePrivilegedIntents) {
      return this.getSnapshot();
    }
    if (this.client) {
      await this.disconnect();
    }

    if (configOverride) {
      this.config = {
        ...DEFAULT_BOT_CONFIG,
        ...configOverride,
        channels: { ...DEFAULT_BOT_CONFIG.channels, ...(configOverride.channels ?? {}) },
        roles: { ...DEFAULT_BOT_CONFIG.roles, ...(configOverride.roles ?? {}) },
      };
    }

    this.activeTokenRef = token;
    this.status = 'connecting';
    this.lastError = null;
    this.pushEvent(
      'info',
      usePrivilegedIntents
        ? 'Connecting KURGAN 06 Public Bot to Discord Gateway...'
        : 'Retrying Discord Gateway with standard intents (enable Privileged Intents in Portal for full Roster & Anti-Invite)...'
    );

    const intents = usePrivilegedIntents
      ? [
          GatewayIntentBits.Guilds,
          GatewayIntentBits.GuildMembers,
          GatewayIntentBits.GuildPresences,
          GatewayIntentBits.GuildMessages,
          GatewayIntentBits.MessageContent,
        ]
      : [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages];

    const client = new Client({ intents });
    this.client = client;

    client.on('messageCreate', async (msg) => {
      if (msg.author.bot || !msg.guild || !msg.member) return;
      const isStaff =
        this.isHighCommand(msg.member) || msg.member.permissions.has(PermissionFlagsBits.ManageMessages);

      // Anti-Invite filter
      if (this.config.antiInviteEnabled && !isStaff && INVITE_REGEX.test(msg.content)) {
        try {
          await msg.delete();
        } catch {
          // Ignore missing perms
        }
        const caseId = this.nextModCase(msg.guild.id);
        const logCh = this.findTextChannel(msg.guild, this.config.channels.modLogs);
        if (logCh) {
          await logCh.send({
            embeds: [
              this.makeEmbed(
                `MODERATION CASE #${String(caseId).padStart(4, '0')} — ANTI-INVITE`,
                `\`\`\`ini\n[ TARGET ] ${msg.author.tag}\n[ REASON ] Unauthorized Discord invite deleted\n\`\`\``,
                COLOR_CRIMSON
              ),
            ],
          }).catch(() => {});
        }
        return;
      }

      // Passive XP with cooldown
      const key = `${msg.guild.id}:${msg.author.id}`;
      const now = Date.now();
      const last = this.xpCooldowns.get(key) ?? 0;
      if (now - last >= this.config.xpCooldownSeconds * 1000) {
        this.xpCooldowns.set(key, now);
        const cur = this.xpStore.get(key) ?? { xp: 0, level: 0, messages: 0 };
        const gain = Math.floor(Math.random() * (this.config.xpMax - this.config.xpMin + 1)) + this.config.xpMin;
        cur.xp += gain;
        cur.messages += 1;
        let needed = 100 * cur.level * cur.level + 150 * cur.level + 100;
        while (cur.xp >= needed) {
          cur.xp -= needed;
          cur.level += 1;
          needed = 100 * cur.level * cur.level + 150 * cur.level + 100;
        }
        this.xpStore.set(key, cur);
      }
    });

    client.on('interactionCreate', async (interaction) => {
      try {
        if (interaction.isChatInputCommand()) {
          await this.handleSlashCommand(interaction);
        } else if (interaction.isButton()) {
          if (interaction.customId === 'k06:verify:open') {
            const modal = new ModalBuilder()
              .setCustomId('k06:verify:modal')
              .setTitle('KURGAN 06 — Official Verification')
              .addComponents(
                new ActionRowBuilder<TextInputBuilder>().addComponents(
                  new TextInputBuilder()
                    .setCustomId('rp_name')
                    .setLabel('In-Game Name (RP Name)')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true)
                ),
                new ActionRowBuilder<TextInputBuilder>().addComponents(
                  new TextInputBuilder()
                    .setCustomId('ingame_id')
                    .setLabel('In-Game ID / Level')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true)
                ),
                new ActionRowBuilder<TextInputBuilder>().addComponents(
                  new TextInputBuilder()
                    .setCustomId('recruiter')
                    .setLabel('Recruiter Name')
                    .setStyle(TextInputStyle.Short)
                    .setRequired(true)
                )
              );
            await interaction.showModal(modal);
          } else if (interaction.customId === 'k06:war:ready' || interaction.customId === 'k06:war:cant_join') {
            const rsvp = this.warRsvps.get(interaction.message.id) ?? {
              ready: new Set<string>(),
              cantJoin: new Set<string>(),
            };
            const tag = `<@${interaction.user.id}>`;
            rsvp.ready.delete(tag);
            rsvp.cantJoin.delete(tag);
            if (interaction.customId === 'k06:war:ready') rsvp.ready.add(tag);
            else rsvp.cantJoin.add(tag);
            this.warRsvps.set(interaction.message.id, rsvp);

            const base = interaction.message.embeds[0];
            if (base) {
              const updated = EmbedBuilder.from(base).setFields(
                ...(base.fields ?? []).filter((f) => !f.name.startsWith("I'm Ready") && !f.name.startsWith("Can't Join")),
                {
                  name: `I'm Ready (${rsvp.ready.size})`,
                  value: rsvp.ready.size ? [...rsvp.ready].join('\n') : 'None yet',
                  inline: true,
                },
                {
                  name: `Can't Join (${rsvp.cantJoin.size})`,
                  value: rsvp.cantJoin.size ? [...rsvp.cantJoin].join('\n') : 'None yet',
                  inline: true,
                }
              );
              await interaction.update({ embeds: [updated] });
            }
          } else if (interaction.customId === 'k06:ticket:close' && interaction.guild && interaction.channel?.type === ChannelType.GuildText) {
            const textCh = interaction.channel as TextChannel;
            await interaction.reply({
              embeds: [this.makeEmbed('CLOSING TICKET', 'Archiving transcript and deleting channel...', COLOR_CRIMSON)],
            });
            const msgs = await textCh.messages.fetch({ limit: 100 });
            const lines = [...msgs.values()]
              .reverse()
              .map((m) => `[${m.createdAt.toISOString()}] ${m.author.tag}: ${m.content || '[Embed]'}`);
            const logCh =
              this.findTextChannel(interaction.guild, this.config.channels.ticketLogs) ??
              this.findTextChannel(interaction.guild, this.config.channels.modLogs);
            if (logCh) {
              const file = new AttachmentBuilder(Buffer.from(lines.join('\n'), 'utf8'), {
                name: `transcript-${textCh.name}.txt`,
              });
              await logCh.send({
                embeds: [this.makeEmbed('TICKET ARCHIVED', `Closed #${textCh.name} by ${interaction.user.tag}`, COLOR_ROYAL)],
                files: [file],
              });
            }
            setTimeout(() => {
              textCh.delete('Ticket closed').catch(() => {});
            }, 3000);
          } else if (
            (interaction.customId === 'k06:verify:approve' || interaction.customId === 'k06:verify:deny') &&
            interaction.member
          ) {
            const gm = interaction.member as GuildMember;
            if (!this.isHighCommand(gm)) {
              await interaction.reply({
                embeds: [this.makeEmbed('ACCESS DENIED', 'High Command only.', COLOR_CRIMSON)],
                ephemeral: true,
              });
              return;
            }
            const approved = interaction.customId === 'k06:verify:approve';
            const updated = this.makeEmbed(
              approved ? 'VERIFICATION APPROVED' : 'VERIFICATION DENIED',
              `Reviewed by **${interaction.user.tag}**.`,
              approved ? COLOR_GOLD : COLOR_CRIMSON
            );
            await interaction.update({ embeds: [updated], components: [] });
          }
        } else if (interaction.isModalSubmit() && interaction.customId === 'k06:verify:modal' && interaction.guild && interaction.member) {
          const rpName = interaction.fields.getTextInputValue('rp_name').trim();
          const inGameId = interaction.fields.getTextInputValue('ingame_id').trim();
          const recruiter = interaction.fields.getTextInputValue('recruiter').trim();
          const member = interaction.member as GuildMember;
          const newNick = `${this.config.nicknamePrefix} ${rpName}`.slice(0, 32);
          await member.setNickname(newNick).catch(() => {});

          for (const rName of [this.config.roles.recruits, this.config.roles.member]) {
            const role = interaction.guild.roles.cache.find((r) => r.name.toLowerCase() === rName.toLowerCase());
            if (role) await member.roles.add(role).catch(() => {});
          }

          const logCh = this.findTextChannel(interaction.guild, this.config.channels.verificationLogs);
          if (logCh) {
            const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
              new ButtonBuilder().setCustomId('k06:verify:approve').setLabel('Approve').setStyle(ButtonStyle.Success),
              new ButtonBuilder().setCustomId('k06:verify:deny').setLabel('Deny').setStyle(ButtonStyle.Danger)
            );
            await logCh.send({
              embeds: [
                this.makeEmbed(
                  'INCOMING FACTION VERIFICATION',
                  `\`\`\`ini\n[ APPLICANT ] ${interaction.user.tag}\n[ RP NAME   ] ${rpName}\n[ ID / LVL  ] ${inGameId}\n[ RECRUITER ] ${recruiter}\n\`\`\``,
                  COLOR_ROYAL
                ),
              ],
              components: [row],
            });
          }

          await interaction.reply({
            embeds: [this.makeEmbed('VERIFICATION SUBMITTED', `Welcome to KURGAN 06! Nickname set to \`${newNick}\`.`, COLOR_ROYAL)],
            ephemeral: true,
          });
        } else if (interaction.isStringSelectMenu() && interaction.customId === 'k06:ticket:select' && interaction.guild) {
          const dept = interaction.values[0];
          const safeName = `ticket-${interaction.user.username.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 18)}`;
          const hcRole = interaction.guild.roles.cache.find(
            (r) => r.name.toLowerCase() === this.config.roles.highCommand.toLowerCase()
          );
          const ch = await interaction.guild.channels.create({
            name: safeName,
            type: ChannelType.GuildText,
            permissionOverwrites: [
              { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
              { id: interaction.user.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] },
              ...(hcRole ? [{ id: hcRole.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages] }] : []),
            ],
          });
          const closeRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId('k06:ticket:close').setLabel('Close Ticket').setStyle(ButtonStyle.Danger)
          );
          await ch.send({
            content: `<@${interaction.user.id}>`,
            embeds: [this.makeEmbed(`SUPPORT TICKET — ${dept.toUpperCase()}`, 'High Command has been notified.', COLOR_ROYAL)],
            components: [closeRow],
          });
          await interaction.reply({
            embeds: [this.makeEmbed('TICKET CREATED', `Channel ready: <#${ch.id}>`, COLOR_ROYAL)],
            ephemeral: true,
          });
        }
      } catch (err) {
        const msg = sanitizeSecretFromText(err instanceof Error ? err.message : 'Interaction error', this.activeTokenRef);
        this.pushEvent('error', `Interaction failed: ${msg}`);
        if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
          await interaction
            .reply({ embeds: [this.makeEmbed('COMMAND ERROR', `\`\`\`fix\n${msg}\n\`\`\``, COLOR_CRIMSON)], ephemeral: true })
            .catch(() => {});
        }
      }
    });

    return await new Promise<BotHostSnapshot>((resolve) => {
      const timeout = setTimeout(() => {
        if (this.status === 'connecting') {
          this.status = 'error';
          this.lastError = 'Timed out waiting for Discord Gateway Ready event.';
          this.pushEvent('error', this.lastError);
          client.destroy().catch(() => {});
          this.client = null;
          resolve(this.getSnapshot());
        }
      }, 20000);

      client.once('ready', async (readyClient) => {
        clearTimeout(timeout);
        this.status = 'online';
        this.startedAt = new Date().toISOString();
        this.lastError = null;
        readyClient.user.setActivity('KURGAN 06 | /kurgan roster', { type: ActivityType.Watching });
        this.pushEvent('info', `Online as ${readyClient.user.tag} across ${readyClient.guilds.cache.size} server(s).`);

        try {
          const rest = new REST({ version: '10' }).setToken(token);
          await rest.put(Routes.applicationCommands(readyClient.user.id), {
            body: buildSlashCommandsPayload(),
          });
          this.pushEvent('info', 'Global Public Bot slash commands synced cleanly.');
        } catch (syncErr) {
          const sMsg = sanitizeSecretFromText(
            syncErr instanceof Error ? syncErr.message : 'Slash command sync warning',
            this.activeTokenRef
          );
          this.pushEvent('warn', `Command sync note: ${sMsg}`);
        }
        resolve(this.getSnapshot());
      });

      client.on('error', (err) => {
        const msg = sanitizeSecretFromText(err.message, this.activeTokenRef);
        this.pushEvent('error', `Gateway error: ${msg}`);
      });

      client.login(token).catch(async (err) => {
        clearTimeout(timeout);
        const raw = err instanceof Error ? err.message : 'Discord login failed.';
        const isDisallowedIntents = raw.toLowerCase().includes('disallowed intents');
        if (isDisallowedIntents && usePrivilegedIntents) {
          this.pushEvent(
            'warn',
            'Privileged intents are disabled in Discord Developer Portal. Falling back to standard intents so slash commands stay online.'
          );
          await client.destroy().catch(() => {});
          this.client = null;
          this.status = 'offline';
          const fallbackSnap = await this.host(token, undefined, false);
          resolve(fallbackSnap);
          return;
        }
        const friendly = isDisallowedIntents
          ? 'Enable Presence, Server Members, and Message Content Privileged Intents in Discord Developer Portal.'
          : raw.toLowerCase().includes('invalid token')
            ? 'Discord rejected the bot token. Verify your Bot Token in Discord Developer Portal.'
            : sanitizeSecretFromText(raw, this.activeTokenRef);
        this.status = 'error';
        this.lastError = friendly;
        this.pushEvent('error', friendly);
        client.destroy().catch(() => {});
        this.client = null;
        resolve(this.getSnapshot());
      });
    });
  }

  private async handleSlashCommand(interaction: ChatInputCommandInteraction): Promise<void> {
    if (!interaction.guild || !interaction.member) return;
    const member = interaction.member as GuildMember;
    const guild = interaction.guild;

    if (interaction.commandName === 'setup_channels') {
      if (!this.isHighCommand(member)) {
        await interaction.reply({ embeds: [this.makeEmbed('ACCESS DENIED', 'High Command only.', COLOR_CRIMSON)], ephemeral: true });
        return;
      }
      const created: string[] = [];
      for (const name of [
        this.config.channels.verificationLogs,
        this.config.channels.rankLogs,
        this.config.channels.modLogs,
        this.config.channels.ticketLogs,
      ]) {
        if (!this.findTextChannel(guild, name)) {
          const ch = await guild.channels.create({ name, type: ChannelType.GuildText });
          created.push(`<#${ch.id}>`);
        }
      }
      await interaction.reply({
        embeds: [this.makeEmbed('CHANNELS CONFIGURED', created.length ? `Created: ${created.join(', ')}` : 'All log channels already exist.', COLOR_ROYAL)],
        ephemeral: true,
      });
      return;
    }

    if (interaction.commandName === 'setup_verify') {
      if (!this.isHighCommand(member)) {
        await interaction.reply({ embeds: [this.makeEmbed('ACCESS DENIED', 'High Command only.', COLOR_CRIMSON)], ephemeral: true });
        return;
      }
      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId('k06:verify:open').setLabel('Verify & Join').setStyle(ButtonStyle.Primary)
      );
      if (interaction.channel && 'send' in interaction.channel) {
        await interaction.channel.send({
          embeds: [
            this.makeEmbed(
              'KURGAN 06 — OFFICIAL FACTION VERIFICATION',
              `Click **Verify & Join** below to receive your \`${this.config.nicknamePrefix}\` tag and submit onboarding details to High Command.`,
              COLOR_ROYAL
            ),
          ],
          components: [row],
        });
      }
      await interaction.reply({ embeds: [this.makeEmbed('PANEL DEPLOYED', 'Verification panel posted.', COLOR_ROYAL)], ephemeral: true });
      return;
    }

    if (interaction.commandName === 'setup_tickets') {
      if (!this.isHighCommand(member)) {
        await interaction.reply({ embeds: [this.makeEmbed('ACCESS DENIED', 'High Command only.', COLOR_CRIMSON)], ephemeral: true });
        return;
      }
      const select = new StringSelectMenuBuilder()
        .setCustomId('k06:ticket:select')
        .setPlaceholder('Select a KURGAN 06 support department...')
        .addOptions(
          { label: 'Join Kurgan 06', value: 'Join Kurgan 06' },
          { label: 'Diplomacy / Alliance', value: 'Diplomacy / Alliance' },
          { label: 'Report a Member', value: 'Report a Member' },
          { label: 'General Support', value: 'General Support' }
        );
      if (interaction.channel && 'send' in interaction.channel) {
        await interaction.channel.send({
          embeds: [this.makeEmbed('KURGAN 06 — OFFICIAL SUPPORT DESK', 'Choose a department below to open a private ticket channel.', COLOR_ROYAL)],
          components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(select)],
        });
      }
      await interaction.reply({ embeds: [this.makeEmbed('TICKET DESK DEPLOYED', 'Dropdown panel posted.', COLOR_ROYAL)], ephemeral: true });
      return;
    }

    if (interaction.commandName === 'kurgan') {
      const sub = interaction.options.getSubcommand();
      if (sub === 'roster') {
        await guild.members.fetch().catch(() => {});
        const ranks = [
          this.config.roles.leader,
          this.config.roles.deputy,
          this.config.roles.highCommand,
          this.config.roles.captains,
          this.config.roles.soldiers,
          this.config.roles.recruits,
        ];
        const embed = this.makeEmbed('KURGAN 06 — ACTIVE FACTION ROSTER', `\`\`\`fix\nOFFICIAL CHAIN OF COMMAND • ${guild.name.toUpperCase()}\n\`\`\``, COLOR_GOLD);
        for (const rName of ranks) {
          const role = guild.roles.cache.find((r) => r.name.toLowerCase() === rName.toLowerCase());
          const members = role ? [...role.members.values()].filter((m) => !m.user.bot) : [];
          embed.addFields({
            name: `${rName} (${members.length})`,
            value: members.length ? members.slice(0, 15).map((m) => `• ${m.displayName}`).join('\n') : '*No active personnel*',
          });
        }
        await interaction.reply({ embeds: [embed] });
        return;
      }

      if (!this.isHighCommand(member)) {
        await interaction.reply({ embeds: [this.makeEmbed('ACCESS DENIED', 'High Command only.', COLOR_CRIMSON)], ephemeral: true });
        return;
      }

      if (sub === 'war_announce') {
        const eventType = interaction.options.getString('event_type', true);
        const timeStr = interaction.options.getString('time', true);
        const location = interaction.options.getString('location', true);
        const notes = interaction.options.getString('notes', true);
        const ping = interaction.options.getString('ping') ?? '@Faction';
        const factionRole = guild.roles.cache.find((r) => r.name.toLowerCase() === this.config.roles.faction.toLowerCase());
        const mention = ping === '@everyone' ? '@everyone' : factionRole ? `<@&${factionRole.id}>` : '@everyone';
        const embed = this.makeEmbed(`WAR OPERATION ALERT — ${eventType.toUpperCase()}`, `\`\`\`fix\nPRIORITY DEPLOYMENT ISSUED BY ${member.displayName.toUpperCase()}\n\`\`\``, COLOR_CRIMSON).addFields(
          { name: 'Operation', value: eventType, inline: true },
          { name: 'Time', value: timeStr, inline: true },
          { name: 'Location', value: location, inline: true },
          { name: 'Briefing', value: `\`\`\`yaml\n${notes}\n\`\`\`` },
          { name: "I'm Ready (0)", value: 'None yet', inline: true },
          { name: "Can't Join (0)", value: 'None yet', inline: true }
        );
        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder().setCustomId('k06:war:ready').setLabel("I'm Ready").setStyle(ButtonStyle.Success),
          new ButtonBuilder().setCustomId('k06:war:cant_join').setLabel("Can't Join").setStyle(ButtonStyle.Secondary)
        );
        if (interaction.channel && 'send' in interaction.channel) {
          await interaction.channel.send({ content: mention, embeds: [embed], components: [row] });
        }
        await interaction.reply({ embeds: [this.makeEmbed('ALERT BROADCAST', 'War operation announcement sent.', COLOR_CRIMSON)], ephemeral: true });
        return;
      }

      if (sub === 'strike') {
        const target = interaction.options.getUser('user', true);
        const action = interaction.options.getString('action', true);
        const reason = interaction.options.getString('reason', true);
        const key = `${guild.id}:${target.id}`;
        const cur = this.strikes.get(key) ?? 0;
        const next = action === 'Add' ? cur + 1 : Math.max(0, cur - 1);
        this.strikes.set(key, next);
        await interaction.reply({
          embeds: [
            this.makeEmbed(
              `FACTION STRIKE ${action === 'Add' ? 'ISSUED' : 'REMOVED'}`,
              `\`\`\`ini\n[ TARGET ] ${target.tag}\n[ TOTAL  ] ${next} / ${this.config.strikeAlertThreshold}\n[ REASON ] ${reason}\n\`\`\``,
              action === 'Add' ? COLOR_CRIMSON : COLOR_ROYAL
            ),
          ],
        });
        return;
      }

      if (sub === 'promote' || sub === 'demote') {
        const targetUser = interaction.options.getUser('member', true);
        const reason = interaction.options.getString('reason') ?? 'Command Decision';
        const targetMember = await guild.members.fetch(targetUser.id);
        const ranks = [
          this.config.roles.leader,
          this.config.roles.deputy,
          this.config.roles.highCommand,
          this.config.roles.captains,
          this.config.roles.soldiers,
          this.config.roles.recruits,
        ];
        const curIdx = ranks.findIndex((rn) => targetMember.roles.cache.some((r) => r.name.toLowerCase() === rn.toLowerCase()));
        const nextIdx = curIdx === -1 ? ranks.length - 1 : sub === 'promote' ? curIdx - 1 : curIdx + 1;
        if (nextIdx < 0 || nextIdx >= ranks.length) {
          await interaction.reply({ embeds: [this.makeEmbed('RANK BOUNDARY', 'Member is already at the hierarchy limit.', COLOR_CRIMSON)], ephemeral: true });
          return;
        }
        const nextRole = guild.roles.cache.find((r) => r.name.toLowerCase() === ranks[nextIdx].toLowerCase());
        if (!nextRole) {
          await interaction.reply({ embeds: [this.makeEmbed('MISSING ROLE', `Role @${ranks[nextIdx]} not found.`, COLOR_CRIMSON)], ephemeral: true });
          return;
        }
        if (curIdx >= 0) {
          const oldRole = guild.roles.cache.find((r) => r.name.toLowerCase() === ranks[curIdx].toLowerCase());
          if (oldRole) await targetMember.roles.remove(oldRole).catch(() => {});
        }
        await targetMember.roles.add(nextRole);
        const embed = this.makeEmbed(
          sub === 'promote' ? 'OPERATIVE PROMOTED' : 'OPERATIVE DEMOTED',
          `\`\`\`ini\n[ OPERATIVE ] ${targetMember.displayName}\n[ NEW RANK  ] ${ranks[nextIdx]}\n[ REASON    ] ${reason}\n\`\`\``,
          sub === 'promote' ? COLOR_GOLD : COLOR_CRIMSON
        );
        await interaction.reply({ embeds: [embed] });
        const rankCh = this.findTextChannel(guild, this.config.channels.rankLogs);
        if (rankCh) await rankCh.send({ embeds: [embed] }).catch(() => {});
        return;
      }
    }

    if (interaction.commandName === 'mod') {
      const sub = interaction.options.getSubcommand();
      const caseId = this.nextModCase(guild.id);
      if (sub === 'lock' || sub === 'unlock') {
        const ch = interaction.channel as TextChannel;
        await ch.permissionOverwrites.edit(guild.roles.everyone, { SendMessages: sub === 'lock' ? false : null });
        await interaction.reply({
          embeds: [this.makeEmbed(`CHANNEL ${sub.toUpperCase()}ED — CASE #${String(caseId).padStart(4, '0')}`, `Updated by ${interaction.user.tag}`, sub === 'lock' ? COLOR_CRIMSON : COLOR_ROYAL)],
        });
        return;
      }
      if (sub === 'clear') {
        const amount = interaction.options.getInteger('amount', true);
        const ch = interaction.channel as TextChannel;
        const deleted = await ch.bulkDelete(amount, true);
        await interaction.reply({ embeds: [this.makeEmbed(`PURGED ${deleted.size} MESSAGES`, `Case #${String(caseId).padStart(4, '0')}`, COLOR_CRIMSON)], ephemeral: true });
        return;
      }
      const targetUser = interaction.options.getUser('member', true);
      const reason = interaction.options.getString('reason') ?? 'No reason provided';
      const targetMember = await guild.members.fetch(targetUser.id);
      if (sub === 'kick') await targetMember.kick(reason);
      else if (sub === 'ban') await targetMember.ban({ reason });
      else if (sub === 'timeout') {
        const mins = interaction.options.getInteger('minutes', true);
        await targetMember.timeout(mins * 60 * 1000, reason);
      }
      const embed = this.makeEmbed(`MODERATION ${sub.toUpperCase()} — CASE #${String(caseId).padStart(4, '0')}`, `**Target:** ${targetUser.tag}\n**Reason:** ${reason}`, COLOR_CRIMSON);
      await interaction.reply({ embeds: [embed] });
      const logCh = this.findTextChannel(guild, this.config.channels.modLogs);
      if (logCh) await logCh.send({ embeds: [embed] }).catch(() => {});
      return;
    }

    if (interaction.commandName === 'rank') {
      const target = interaction.options.getUser('member') ?? interaction.user;
      const data = this.xpStore.get(`${guild.id}:${target.id}`) ?? { xp: 0, level: 0, messages: 0 };
      const needed = 100 * data.level * data.level + 150 * data.level + 100;
      const filled = Math.round((data.xp / Math.max(1, needed)) * 12);
      const bar = `[${'█'.repeat(filled)}${'░'.repeat(12 - filled)}]`;
      await interaction.reply({
        embeds: [this.makeEmbed(`OPERATIVE PROFILE — ${target.username}`, `\`\`\`ini\n[ LEVEL ] ${data.level}\n[ XP    ] ${data.xp} / ${needed}\n\`\`\`\n**Progress:** \`${bar}\``, COLOR_GOLD)],
      });
      return;
    }

    if (interaction.commandName === 'leaderboard') {
      const prefix = `${guild.id}:`;
      const rows = [...this.xpStore.entries()]
        .filter(([k]) => k.startsWith(prefix))
        .map(([k, v]) => ({ userId: k.slice(prefix.length), ...v }))
        .sort((a, b) => b.level - a.level || b.xp - a.xp)
        .slice(0, 10);
      const body = rows.length
        ? rows.map((r, i) => `${String(i + 1).padStart(2, '0')}. <@${r.userId}> — LVL ${r.level} (${r.xp} XP)`).join('\n')
        : 'No activity recorded yet.';
      await interaction.reply({ embeds: [this.makeEmbed('KURGAN 06 — TOP 10 LEADERBOARD', body, COLOR_GOLD)] });
      return;
    }

    if (interaction.commandName === 'serverinfo') {
      await interaction.reply({
        embeds: [this.makeEmbed(`SERVER DOSSIER — ${guild.name}`, `\`\`\`yaml\nServer ID: ${guild.id}\nMembers:   ${guild.memberCount}\nRoles:     ${guild.roles.cache.size}\n\`\`\``, COLOR_ROYAL)],
      });
      return;
    }

    if (interaction.commandName === 'botinfo') {
      await interaction.reply({
        embeds: [
          this.makeEmbed(
            this.config.botName,
            `\`\`\`ini\n[ MODE    ] Public Bot (Global Slash Sync)\n[ SERVERS ] ${this.client?.guilds.cache.size ?? 0}\n[ PING    ] ${Math.round(this.client?.ws.ping ?? 0)} ms\n\`\`\``,
            COLOR_ROYAL
          ),
        ],
      });
      return;
    }

    if (interaction.commandName === 'embed') {
      if (!this.isHighCommand(member)) {
        await interaction.reply({ embeds: [this.makeEmbed('ACCESS DENIED', 'High Command only.', COLOR_CRIMSON)], ephemeral: true });
        return;
      }
      const ch = interaction.options.getChannel('channel', true) as TextChannel;
      const title = interaction.options.getString('title', true);
      const message = interaction.options.getString('message', true);
      const col = interaction.options.getString('color') ?? 'royal';
      const hex = col === 'crimson' ? COLOR_CRIMSON : col === 'gold' ? COLOR_GOLD : COLOR_ROYAL;
      await ch.send({ embeds: [this.makeEmbed(title, message, hex)] });
      await interaction.reply({ embeds: [this.makeEmbed('EMBED SENT', `Delivered to <#${ch.id}>`, COLOR_ROYAL)], ephemeral: true });
    }
  }

  async disconnect(): Promise<BotHostSnapshot> {
    if (this.client) {
      try {
        await this.client.destroy();
      } catch {
        // Ignore cleanup errors
      }
      this.client = null;
    }
    this.status = 'offline';
    this.startedAt = null;
    this.lastError = null;
    this.pushEvent('info', 'Bot disconnected cleanly from Discord Gateway.');
    return this.getSnapshot();
  }
}
