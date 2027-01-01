import React from 'react';
import LegalPage, { LegalBullet, LegalHeading, LegalParagraph } from '@/components/LegalPage';

const russian = () => import('@/constants/LegalRu').then((texts) => texts.PRIVACY_RU);

export default function PrivacyPolicy() {
    return (
        <LegalPage title="Privacy Policy" russian={russian}>
                <LegalParagraph>Effective Date: January 1, 2027</LegalParagraph>
                <LegalHeading>1. Information We Collect</LegalHeading>
                <LegalParagraph>
                    Blockerino collects only what it needs to run the game. Depending on how you sign in and play, this includes:
                </LegalParagraph>
                <LegalBullet>Discord sign-in: your Discord User ID, username, display name and avatar. Other players do not see the ID: we keep a copy of the picture in our own storage and delete it together with your account.</LegalBullet>
                <LegalBullet>Email or Google sign-in: your email address, and for Google your name and profile picture, a copy of which we keep in our own storage and delete together with your account. Passwords are handled by our authentication provider and are never visible to us in plain text.</LegalBullet>
                <LegalBullet>Game data: your player name, scores, Elo rating, match history, season results and rewards, achievements, friends list, shop purchases and equipped cosmetics, and game ratings.</LegalBullet>
                <LegalBullet>Chat content (if you use chats): the messages and pictures you send, the guilds and groups you belong to, the players you block, the reports you send, and when you accepted the chat rules.</LegalBullet>
                <LegalBullet>Matchmaking data: temporary room and match information needed to connect you with an opponent.</LegalBullet>
                <LegalParagraph>
                    Some settings and progress (language, sound, saved games, offline scores) are also stored locally on your device or in your browser.
                </LegalParagraph>

                <LegalHeading>2. How We Use Data</LegalHeading>
                <LegalBullet>Saving your progress, ratings, rewards and purchases.</LegalBullet>
                <LegalBullet>Showing your name and avatar on leaderboards, in friend lists and in matches.</LegalBullet>
                <LegalBullet>Running real-time multiplayer and matchmaking.</LegalBullet>
                <LegalBullet>Delivering your messages and pictures to the people in the chat.</LegalBullet>
                <LegalBullet>Preventing cheating and abuse, and reviewing reports about chat content.</LegalBullet>
                <LegalParagraph>
                    We do not sell, rent or share your personal information with advertisers or data brokers.
                </LegalParagraph>

                <LegalHeading>3. Discord Activity and Rich Presence</LegalHeading>
                <LegalParagraph>
                    When you play inside a Discord Activity, Blockerino asks for the identify and rpc.activities.write permissions. We use the second one only to show your current status on your Discord profile, for example the game mode you are playing, whether you are in a menu, a match or searching for an opponent, and for how long. We do not read your Discord messages, servers, friends or other activity.
                </LegalParagraph>

                <LegalHeading>4. Third-Party Services</LegalHeading>
                <LegalParagraph>
                    We rely on Discord (sign-in and Activity), Google (optional sign-in) and Supabase (database, authentication and server functions). Their handling of data is governed by their own privacy policies.
                </LegalParagraph>

                <LegalHeading>5. Anonymous Usage Statistics</LegalHeading>
                <LegalParagraph>
                    To understand which parts of the game are used and where players get stuck, the application records anonymous usage events in our own database on Supabase. No third-party analytics or advertising service receives them.
                </LegalParagraph>
                <LegalBullet>What is recorded: screens opened, game modes started and finished, final scores, purchases of in-game items, the application version and platform, and a random identifier the application generates for itself (it is not a hardware or advertising identifier).</LegalBullet>
                <LegalBullet>If you are signed in, the server also links events to your account identifier. Guests are not linked to any account.</LegalBullet>
                <LegalBullet>Events are deleted automatically after 180 days.</LegalBullet>
                <LegalBullet>Discord Activity: when the game is opened as a Discord Activity, one event records whether it was opened in a server or in a direct message, the Discord platform (desktop or mobile) and, for a server, that server's numeric identifier. This event is not linked to your account and is deleted after 90 days.</LegalBullet>
                <LegalBullet>Crash reports: if the application crashes, it records the error text, a short technical trace, the screen you were on, the application version and your system version, in the same database and under the same switch. They are deleted after 90 days.</LegalBullet>
                <LegalBullet>You can switch collection off at any time in Options, under Privacy. The application then stops recording and discards events that were not yet sent.</LegalBullet>

                <LegalHeading>6. Sign-In, Friends and Notifications</LegalHeading>
                <LegalBullet>Sign-in: if you sign in with Discord or Google, or with an email address, our authentication provider (Supabase) receives your account identifier, display name, email address and profile picture from that service. We use them only to run your account.</LegalBullet>
                <LegalBullet>Friends: friend requests and accepted friendships are stored with your account, and friends can see your nickname and season score.</LegalBullet>
                <LegalBullet>Online status: while the app is open and you are signed in, it tells our server about once a minute that you are here. Only your accepted friends can see a green dot next to your name, for as long as the last signal is under two minutes old; nobody else can see it, and it is hidden when you choose "Nobody" for your profile in Options. The signal is deleted after two days.</LegalBullet>
                <LegalBullet>Player profile: other players can open your profile from leaderboards, rankings and friend lists. It shows your nickname, avatar, Versus rating, high scores, your wins, losses and draws in each game (the application sends these counters to your account so they survive a new phone) and your three rarest achievements. It never shows your email address, coins or purchases. In Options, under Privacy, you choose who can see these details: everyone, only friends, or nobody. Your nickname and avatar stay visible in leaderboards either way. Signed-in players only; guests have no profile data on our servers.</LegalBullet>
                <LegalBullet>Profile photo (optional): if you choose a photo as your avatar, the app crops and shrinks it on your device and uploads it to our storage on Supabase. It is visible to other players who open your profile or see you on a leaderboard. Only you can change or delete it, it is deleted when you replace it or delete your account, and other players can report pictures that break the rules.</LegalBullet>
                <LegalBullet>Push notifications (Android and iOS apps): if you allow notifications, a push token that identifies your device is stored with your account and sent to Expo and Google Firebase Cloud Messaging, which deliver the messages. We send notifications about being overtaken on the leaderboard, a streak that is about to end, the end of a season, a friend inviting you to a match (only while the invitation is fresh, a few minutes) and new private or guild messages. A notification about a message carries the sender's nickname, the guild's name and the first 80 characters of the message, so these pass through Expo and Google; our own copy of it is deleted within two hours. Messages have a switch of their own in Settings. Reminders to come back are made by your phone itself and nothing is sent for them. Switch them off in your device settings or in the app; the token is then removed.</LegalBullet>
                <LegalBullet>In the web version and in Discord, the same messages are shown inside the game when you open it.</LegalBullet>

                <LegalHeading>7. Chats, Guilds and Pictures</LegalHeading>
                <LegalBullet>Chats are optional and work only for signed-in players who accepted the chat rules.</LegalBullet>
                <LegalBullet>Who sees a message: in the global chat every signed-in player; in a guild, group or private chat only its members. Your nickname and avatar are shown next to it. Guild names, descriptions and member lists are visible to all signed-in players.</LegalBullet>
                <LegalBullet>Pictures: the app opens only the picture you pick in the system photo picker (or paste in a browser) and does not ask for access to your gallery. Before sending, it is shrunk and re-encoded on your device, which removes embedded data such as the place and the device model. Pictures are stored in private storage on Supabase, open only for the members of the chat, and cannot be sent to the global chat.</LegalBullet>
                <LegalBullet>Moderation: chats are encrypted in transit but not end-to-end. We do not read private, group or guild chats. When somebody reports a message, a copy of that message and its picture is shown to our moderator together with the names involved. A report about a player shows their latest messages from the global chat. We do not tell the reported player who sent the report.</LegalBullet>
                <LegalBullet>How long we keep it: global chat messages for 90 days; guild, group and private messages until you delete them, the chat is closed or you delete your account. A message you delete disappears from the chat at once and is erased from the database within 30 days. Closed reports are erased after 180 days.</LegalBullet>
                <LegalBullet>Deleting your account deletes your messages, pictures, memberships, blocks and reports.</LegalBullet>
                <LegalBullet>We do not use messages or pictures for advertising, do not train AI models on them and do not sell them.</LegalBullet>

                <LegalHeading>8. Security and Retention</LegalHeading>
                <LegalParagraph>
                    Data is stored on Supabase infrastructure with Row Level Security and encrypted connections. Unless a shorter time is given above, we keep your data while your account exists, and delete it when you ask us to.
                </LegalParagraph>

                <LegalHeading>9. Your Rights and Data Deletion</LegalHeading>
                <LegalParagraph>
                    You can delete your account and associated data yourself in the app (Profile, Delete account); the steps are also on blockerino.aionerdlin.me/delete-account. You can also ask us to access, correct or delete it by emailing nerdlinnut@gmail.com. Please write from the email linked to your account or include your player name so we can find it.
                </LegalParagraph>

                <LegalHeading>10. Children</LegalHeading>
                <LegalParagraph>
                    Blockerino is not directed at children under 13, and we do not knowingly collect their data. If you believe a child has provided data, contact us and we will remove it.
                </LegalParagraph>

                <LegalHeading>11. Policy Changes</LegalHeading>
                <LegalParagraph>
                    We may update this Privacy Policy as the game evolves. The current version is always on this page, with its effective date at the top. Continued use after a change means you accept the updated policy.
                </LegalParagraph>

                <LegalHeading>12. Contact</LegalHeading>
                <LegalParagraph>
                    Questions about privacy: nerdlinnut@gmail.com.
                </LegalParagraph>
        </LegalPage>
    );
}
