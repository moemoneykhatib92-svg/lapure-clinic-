# LaPure Medical Clinic — website

Single-page website for LaPure Medical Clinic, Amman, Jordan.

Live site: [lapure-clinic-31c711.freebuff.site](https://lapure-clinic-31c711.freebuff.site)

The site has English and Arabic text, an appointment request form, a live chat button, a social photo slideshow with Instagram and Facebook photos, and an admin panel for editing the text and photos.

## Features

- **Single-page site** — top bar, hero, treatments, booking form, approach, clinicians, Google reviews, contact, FAQ, and certification sections.
- **Before & after** — a photo slider in the Treatments section with real clinic before-and-after posts. Use the arrows or dots to change the result. The **Before & after** tab in the admin panel lets you add, edit, reorder or remove results. Each result uses a file in the site (`images/…`) or an image link from another site (`https://…`, `www.…`, `//…` or plain `http://…`). The admin panel can also upload a picture from your computer: the panel shrinks it to a JPEG under 900 KB and sends it to `POST /api/result-image` (admin key required). The Worker keeps the file in the D1 table `result_images` (JPEG, PNG or WebP, checked by the file bytes) and serves it at `GET /api/result-image/<id>`, so the result does not depend on another site. `content.json` stores that path as the result `src`. A link to a web page also works: the site picks the page's main picture. Social media post links work too: Instagram post links and Facebook photo and post links are read with a search crawler address that shows the page without a login, and TikTok links use its public oEmbed answer. No social token is needed for these links. Pictures from other sites load through `/api/image?url=…` in `deploy/worker.js`, which fetches the picture from the server (so hotlink blocks and plain http links still work) and falls back to the direct link in the browser. The image service stops reading a picture after 12 MB (counted while reading, not only from the header) and reads only the first 400 KB of a web page for the page's main picture (1024 KB for Facebook and Instagram pages), so a big page still works. It allows 60 picture requests per minute for each visitor (hashed IP, fixed one-minute window in the D1 table `image_hits`); more requests get HTTP 429 with `Retry-After: 60`. The site builds the slider from `content.json`, so a result with no image path or link does not show. If an image cannot load, the slider removes it so the other results still work.
- **Mobile quick actions** — three round floating buttons (Call, WhatsApp, Book) stacked above the chat button on phones and desktop.
- **FAQ** — common questions with short answers, right below the Contact section. Each question opens and closes when clicked. The text is in English and Arabic. The **FAQ** tab in the admin panel lets you add, edit, reorder or remove questions. The site builds the FAQ list from `content.json`, so empty questions do not show.
- **English and Arabic** — a language button switches all text between English and Arabic.
- **Appointment form** — sends the request to the live booking service. The clinic sees it in the admin panel.
- **Visit reminder** — one day before an approved visit, the site sends a reminder email in English and Arabic from the same Gmail sender. The email has a Confirm link and a Cancel link. Confirm marks the visit as confirmed in the admin panel. Cancel declines the booking. When the admin changes the appointment date or time, the reminder is sent again for the new date.
- **Social slideshow** — four photo tiles that change every few seconds from a pool of 12 photos, mixed from Instagram and Facebook. The link goes to the page that matches the photo. The booking service checks the clinic's Instagram and Facebook every 10 minutes, keeps the newest 12 mixed photos with no picture twice, and newer posts replace older ones in the pool. The page asks the booking service for the list when it opens and once a minute after that.
- **Live chat** — a "Chat with us" button at the bottom of the page opens a chat window. The visitor writes a message, and the clinic answers from the **Chat** panel in the admin panel. The chat window checks for new replies every 2 seconds while the page is open, even when the chat window is closed, so the notification sound still plays. The admin panel keeps a live connection open, so new messages show at once. A notification sound plays in the admin panel for each new visitor message, and in the visitor chat window for each new clinic reply. The sound starts after the first click or tap on the page, as browsers require. A backup check every 15 seconds runs in case the live connection drops. Both the chat window and the admin Chat panel always use the live site, from the preview site and GitHub Pages too, so all conversations are in one place. Outside clinic hours (Saturday to Thursday, 10:00–19:00 Jordan time; Friday closed), the chat sends one automatic reply with the clinic hours, in the visitor's language. It repeats only after 12 hours. A visitor who comes back on the same phone sees the old conversation at once: the messages are saved in the chat. The page also keeps a copy in the phone browser, so the history shows before the page connects.
- **Admin panel** (`admin.html`) — Dashboard, Bookings, Chat, Mail, Text, Social photos, Page images, and Settings.
  - Dashboard: text and photo counts, a booking status chart (new requests, approved, declined), a chat status chart (needs reply, answered), and visit stats for the last 8 weeks — bookings per week (approved visits by appointment date), forms sent (appointment requests), and chats started. Weeks start on Monday, Jordan time.
  - Text: every line in English and Arabic, saved in `content.json`.
  - Social photos: the photo pool, order, alt text, and crop focus.
  - Page images: the hero, treatment, clinic, and doctor photos.
  - Settings: slideshow on or off, and seconds between changes.
  - Bookings: new requests from the form. You can approve, decline, or delete each one.
  - FAQ: the questions and answers in the FAQ section. Add a question, edit it in English and Arabic, move it up or down, or remove it. Press Save and deploy to publish.
  - Before & after: the photos in the results slider in the Treatments section. Add, edit, reorder or remove results, with the image path or link, caption and alt text in English and Arabic. Press Save to publish live (see below).
  - Chat: conversations from the site, with an unread badge on the Chat tab. You can delete a conversation from the chat view.
  - Bookings: each approved booking shows the reminder state — sent, patient confirmed, or patient cancelled from the reminder link.
- **Local server** (`local-server.js`) — runs the whole site and the booking service on your computer for testing.

## Files

| Path | What it is |
| --- | --- |
| `index.html` | The page markup |
| `styles.css` | Page styles |
| `script.js` | Language switch, slideshow, form submit, content loading |
| `content.json` | All editable text, photo list, image paths, and settings |
| `admin.html`, `admin.css`, `admin.js` | Admin panel |
| `local-server.js` | Local server for the site and the booking service |
| `deploy/worker.js` | Booking service for the hosted site (Cloudflare Worker + D1) |
| `deploy/manifest.json` | Deploy manifest for the hosted site |
| `images/` | Site photos; social photos are in `images/social/` |

## Run it locally

You need [Bun](https://bun.sh) (version 1.0 or newer).

```sh
bun local-server.js
```

Then open:

- Site: <http://127.0.0.1:4181/>
- Admin panel: <http://127.0.0.1:4181/admin.html>

The appointment form and the admin panel use the live site for bookings, on any address (also on localhost). So every request sent from the form shows in the panel, and the live admin key works in the local panel too.

The local booking API uses the local admin key `local-admin`. To use a different key, set the `ADMIN_KEY` variable when you start the server:

```sh
ADMIN_KEY=my-secret-key bun local-server.js
```

Local bookings are saved in `deploy/local-bookings.json`. This file is made when the first booking arrives and is not in the repository.

The panel reads bookings from the live site by default, even when you open it on localhost. You can change **Site address** on the lock screen or in the Bookings section. To read the local server's bookings instead, set it to `http://127.0.0.1:4181` and use the local key `local-admin`.

## Booking service

The booking service has these routes:

| Method | Path | Who can call it | What it does |
| --- | --- | --- | --- |
| `POST` | `/api/bookings` | Anyone (the site form) | Creates a new request |
| `GET` | `/api/bookings` | Admin only | Lists all bookings |
| `POST` | `/api/bookings/status` | Admin only | Sets a booking to `pending`, `approved`, or `declined`. Approving also sends the approval email. Accepts `appointmentDate` (`YYYY-MM-DD`) and `appointmentTime` (`HH:MM`) for the email. |
| `POST` | `/api/bookings/approve-email` | Admin only | Sends the approval email again for an approved booking. Accepts `appointmentDate` and `appointmentTime` for the email. |
| `POST` | `/api/bookings/delete` | Admin only | Deletes a booking |
| `GET` | `/api/bookings/visit?token=...&action=confirm\|cancel` | Anyone with the link from the reminder email | Confirms or cancels the visit and shows a small English and Arabic page |
| `GET` | `/api/stats` | Admin only | Visit stats for the last 8 weeks: forms sent, approved bookings, chats started |
| `GET` | `/api/social` | Anyone (the site) | Newest photos from the clinic's Instagram and Facebook |
| `GET` | `/api/social/image?id=...` | Anyone (the site) | Serves one social photo through the site |
| `POST` | `/api/social/refresh` | Admin only | Checks Instagram and Facebook for new photos now |
| `POST` | `/api/chat/send` | Anyone (the chat window) | Sends a visitor message. Accepts `threadId`, `text`, and an optional `name`. |
| `GET` | `/api/chat/messages?threadId=...` | Anyone with the thread ID (the chat window) | Lists the messages in that conversation |
| `GET` | `/api/chat/threads` | Admin only | Lists conversations, newest first, with unread counts |
| `GET` | `/api/chat/thread?threadId=...` | Admin only | Lists one conversation's messages and marks it as read |
| `POST` | `/api/chat/reply` | Admin only | Sends a clinic reply. Accepts `threadId` and `text`. |
| `POST` | `/api/chat/delete` | Admin only | Deletes a conversation and all its messages. Accepts `threadId`. |
| `GET` | `/api/chat/events` | Admin only | Live stream for the admin Chat panel. Sends a signal when a conversation changes. |

Admin routes need the header `x-admin-key` with the admin key.

On the hosted site, the booking service is `deploy/worker.js`. It stores bookings in a D1 database (`env.DB`) and reads the admin key from the Worker secret `ADMIN_KEY`. The key is not in the code. The local server follows the same rules but keeps bookings in a JSON file.

## Edit text and photos

1. Start the local server and open the admin panel, or open the admin panel on the live site.
2. Change the text, photos, or settings.
3. Press **Save**. When the panel is unlocked with the admin key and the site service is online, Save sends the content to `/api/content` and the site serves it at once from the D1 table `site_content`. HTML can be published this way and needs no deploy.
4. If the panel cannot publish (for example, a local file or no admin key), Save writes `content.json` instead. Deploy the site to publish that copy.

Live content and the `content.json` file: the site serves the newer copy by `updatedAt`. The admin sets `updatedAt` when it saves. If you edit `content.json` by hand in the repository, set `updatedAt` to a new time before deploy so the deployed file wins over older live content. `DELETE /api/content` with the admin key removes the live copy and serves the file again.

## Notes

- **Social updates** — the booking service checks the clinic's Instagram and Facebook through the Meta Graph API. It checks at most once every 10 minutes (on site traffic, since there is no scheduled job) and keeps up to 30 photos per platform. The social section gets 12 photos: the newest 6 Instagram and newest 6 Facebook when both have photos, then the newest leftovers to fill 12. A photo never shows twice (checked by post ID and by picture link). New posts replace the older photos in the 12, and the page puts them into the slideshow. It needs these Worker secrets: `SOCIAL_TOKEN` (long-lived Facebook Page access token with `pages_read_engagement`, `pages_show_list` and `instagram_basic`), `FB_PAGE_ID` (Facebook Page ID), and `IG_USER_ID` (Instagram Business account ID linked to the page). Without them, the slideshow uses the photos in `content.json`. While the service returns photos, they replace the `content.json` pool in the social section. Photo links from Instagram and Facebook expire, so the service serves each photo through `/api/social/image` and gets a fresh link when needed.
- **Visit reminder** — the reminder check runs on site traffic and at most once every 5 minutes. It sends an email only for approved bookings whose appointment date is tomorrow (Jordan time) and that have no reminder yet. Each reminder has a random token, so the Confirm and Cancel links work only for that booking. A reminder needs the Gmail app password in `SMTP_PASS`, the same as the approval email. The check runs only when the site gets a request, so a day with no visits sends no reminder until the next request.
- **Live chat** — the site keeps a random chat ID in the visitor's browser, so a visitor sees only their own conversation. The page keeps a copy of the messages in the browser (`lapure-chat-history`) and reads the saved conversation from the site when the page opens. Chat messages are stored in the D1 tables `chat_threads` and `chat_messages`. The visitor can send up to 20 messages per minute. The clinic sees new messages at once when the admin panel is open; keep the admin panel open in a tab to reply live. The admin panel listens on a live stream (`/api/chat/events`) and falls back to a check every 15 seconds. The local server saves test chats in `deploy/local-chat.json`, which is not in the repository. On hosted copies of the site (the preview site, the live site and GitHub Pages), the chat window and the admin Chat panel all use the live site, so every conversation reaches the live admin panel.
- The slideshow stops when the browser tab is hidden or when the visitor's system asks for less motion.
- Booking requests include the patient's name, phone, email, and note. Keep the admin key private and do not commit booking data.
