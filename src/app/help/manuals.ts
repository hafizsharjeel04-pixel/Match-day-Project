// User manual content. Each manual is a list of sections; each section has steps.
export type Step = string;
export type Section = { id: string; title: string; intro?: string; steps: Step[]; tip?: string; link?: { href: string; label: string } };

export const PLAYER_MANUAL: Section[] = [
  {
    id: "account", title: "Create your account",
    steps: [
      "Click Sign up (top right).",
      "Enter your name, email and a password of at least 8 characters, then click Sign up.",
      "If asked, open the confirmation email and click the link. Then log in.",
      "Forgot your password? On the Log in page click “Forgot password?” and follow the email link.",
    ],
    link: { href: "/signup", label: "Sign up" },
  },
  {
    id: "profile", title: "Set up your profile",
    steps: [
      "Open your name in the top menu (or My profile on mobile).",
      "Add a photo, your preferred area, the sports you play, position and experience.",
      "Tick “Let captains find me in player search” if you want captains to invite you to games.",
      "Click Save profile. Your email is never shown to other players.",
    ],
    link: { href: "/profile", label: "My profile" },
  },
  {
    id: "find", title: "Find a venue",
    steps: [
      "Click Find a venue.",
      "Choose an area and a sport. You can also filter by maximum price and minimum rating.",
      "Results are sorted by rating. The number next to the stars shows how many reviews there are.",
      "If a venue has several branches, choose the branch closest to you.",
    ],
    link: { href: "/search", label: "Find a venue" },
  },
  {
    id: "book", title: "Book a slot",
    steps: [
      "Open a branch page. On the right side, under Book a slot:",
      "1 — choose the activity (for example Futsal), 2 — choose a court, 3 — pick a date.",
      "4 — choose a green “Available” slot. Grey slots are booked, on hold, closed or in the past.",
      "Check the time and price, then click Request booking.",
      "Your request is Pending. The slot is held for you while the venue decides (usually 15 minutes).",
      "You get a notification (🔔) when the venue confirms or rejects. Payment is made at the venue.",
    ],
    tip: "Only one person can book a court at a time. If someone else takes the slot first, you will see a message and can pick another slot.",
  },
  {
    id: "bookings", title: "Manage your bookings",
    steps: [
      "Open Dashboard → All bookings (or My bookings).",
      "Upcoming shows Pending and Confirmed bookings. Past & closed shows completed, rejected, cancelled and expired ones.",
      "To cancel, open the booking, write a reason and click Cancel booking. You can cancel only before the start time.",
    ],
    link: { href: "/bookings", label: "My bookings" },
  },
  {
    id: "squad", title: "Create a squad and invite friends",
    steps: [
      "Open Squads, type a squad name and click Create squad. You become the Captain.",
      "On the squad page, under Invite links, click Create new invite link.",
      "Click Copy or WhatsApp and send the link to your friends. They open it, log in and click Join squad.",
      "Captains can remove members, revoke a link, or make another member captain.",
    ],
    link: { href: "/squads", label: "Squads" },
  },
  {
    id: "match", title: "Organise a match and collect RSVPs",
    steps: [
      "First get a booking confirmed by the venue.",
      "Open your squad (as captain) and click the confirmed booking under “Create a match from a confirmed booking”.",
      "Add a title, number of players needed, an optional RSVP deadline and notes, then click Create match.",
      "Every squad member gets a notification and taps In, Maybe or Out on the match page.",
      "The match page shows how many are In, Maybe, Out and who has not replied.",
    ],
  },
  {
    id: "players", title: "Find more players",
    steps: [
      "Open Players to search players who chose to be discoverable.",
      "Filter by area or sport, then open a profile.",
      "Captains can invite the player to join the squad or to play in a specific match.",
      "Invitations you receive appear in Dashboard → invitations, where you can Accept or Decline.",
    ],
    link: { href: "/players", label: "Players" },
  },
  {
    id: "ratings", title: "Ratings and reports",
    steps: [
      "After a completed booking, open it from My bookings and rate the venue (1–5 stars).",
      "After a completed match where you were “In”, open the match and rate teammates who were also “In”.",
      "You can rate each venue booking or teammate only once. You cannot rate yourself.",
      "See something abusive or fake? Click Report under the review or profile. The MatchDay team will check it.",
    ],
    tip: "Ratings are opinions from other players, not verified skill scores.",
  },
];

export const VENUE_MANUAL: Section[] = [
  {
    id: "access", title: "Getting access",
    steps: [
      "Sign up on MatchDay like a normal user.",
      "Ask the MatchDay Super Admin to assign your account to your venue business.",
      "After that, My Venue appears in the top menu. This is your venue dashboard.",
      "If you manage more than one business, use the Switch box at the top of My Venue.",
    ],
    link: { href: "/manage", label: "My Venue" },
  },
  {
    id: "business", title: "Business profile",
    steps: [
      "Open My Venue → Business profile.",
      "Enter the business name, a description and upload your logo. Click Save.",
      "The status badge shows Draft, Pending, Published or Suspended. Customers only see Published venues.",
    ],
    link: { href: "/manage/business", label: "Business profile" },
  },
  {
    id: "branch", title: "Add a branch (location)",
    steps: [
      "Open My Venue → Branches & courts → + Add a branch.",
      "Enter the branch name (for example “DHA Phase 6”), area, full address, phone and email.",
      "Add facilities separated by commas (Parking, Washrooms, Floodlights) and upload up to 8 photos.",
      "Optional: add latitude and longitude so customers get a Google Maps link.",
      "Click Create branch. Each branch has its own courts, schedule and prices.",
    ],
    link: { href: "/manage/branches", label: "Branches & courts" },
  },
  {
    id: "court", title: "Add a court",
    steps: [
      "Open a branch and click + Add a court.",
      "Enter the court name (Court 1), format (5-a-side), capacity, and tick Indoor if it is indoor.",
      "Tick every activity this court supports (for example Futsal and Badminton for a multi-purpose hall).",
      "Click Add court & set schedule. You are taken to the court page.",
    ],
  },
  {
    id: "schedule", title: "Set the weekly schedule and prices",
    steps: [
      "On the court page, under Weekly schedule & prices, tick the days.",
      "Set the opening and closing time. If closing is earlier than opening (for example 16:00 → 03:00), it runs past midnight.",
      "Choose the slot length (30–120 minutes) and the price per slot in rupees. Click Add schedule.",
      "Different weekend prices? Add a second row for Friday–Sunday with the other price.",
      "To change a row, delete it and add a new one. Changes apply only to new bookings.",
    ],
    tip: "A court without a schedule cannot be booked. It shows a yellow “No schedule” label on the branch page.",
  },
  {
    id: "publish", title: "Go live",
    steps: [
      "When your branches, courts and schedules are ready, open Business profile.",
      "Click Submit for approval. The status becomes Pending.",
      "The Super Admin reviews and publishes your venue. Customers can then find and book it.",
    ],
  },
  {
    id: "requests", title: "Handle booking requests",
    steps: [
      "Open My Venue → Booking requests. New requests also appear as notifications (🔔).",
      "Pending tab: click Confirm, or write a reason and click Reject.",
      "Decide before the hold time ends, otherwise the request expires and the slot is released.",
      "Confirmed upcoming tab: you can cancel a confirmed booking with a reason. The customer is notified.",
      "Use the branch buttons at the top to see one branch or all branches.",
    ],
    link: { href: "/manage/bookings", label: "Booking requests" },
  },
  {
    id: "closures", title: "Closures, maintenance and temporary closing",
    steps: [
      "Open a branch → Closures & maintenance.",
      "Choose the whole branch or one court, set From and To, add a reason (for example “Eid holiday”) and click Add closure.",
      "Those slots show as Closed to customers. Existing confirmed bookings are not cancelled automatically — check Booking requests.",
      "To pause a whole branch, open Edit branch details and set the status to Temporarily closed.",
      "To stop one court, open the court → Edit court and untick Active.",
    ],
  },
  {
    id: "stats", title: "Statistics and reviews",
    steps: [
      "My Venue → Overview shows pending requests, upcoming bookings, completed bookings, booked value and rating.",
      "Use the branch buttons to see one branch or all branches together.",
      "My Venue → Reviews lists all customer reviews. Write a public response if you want.",
    ],
  },
];

export const SUPER_ADMIN_MANUAL: Section[] = [
  {
    id: "onboard", title: "Add a new venue and its Sub-Admin",
    steps: [
      "Ask the venue owner to sign up on MatchDay.",
      "Open Admin → Venues. Enter the business name, choose the owner from the list and click Create business.",
      "On the business page you can add more Sub-Admins or revoke access.",
      "To add branches and courts yourself, click Open in venue dashboard.",
    ],
    link: { href: "/admin/businesses", label: "Venues" },
  },
  {
    id: "approve", title: "Approve, publish or suspend",
    steps: [
      "Admin → Venues → filter Pending to see venues waiting for approval.",
      "Open a business, choose Published and click Update status. Add a note if needed.",
      "Choose Suspended to hide a venue. Individual branches can be suspended from the same page.",
    ],
  },
  {
    id: "users", title: "Users and roles",
    steps: [
      "Admin → Users & roles. Search by name or email.",
      "Change a role (Player, Sub-Admin, Super Admin) or untick Active to deactivate an account, then click Save.",
    ],
    link: { href: "/admin/users", label: "Users & roles" },
  },
  {
    id: "catalog", title: "Sports and areas",
    steps: [
      "Admin → Activities & areas.",
      "Add new sports (name, icon, team size) or areas. Untick Active to hide one from search and booking.",
    ],
    link: { href: "/admin/catalog", label: "Activities & areas" },
  },
  {
    id: "moderation", title: "Bookings, moderation and logs",
    steps: [
      "Admin → All bookings: confirm, reject or cancel any booking. Every override is logged.",
      "Admin → Reports & reviews: hide or remove reviews (a reason is required) and update report status.",
      "Admin → Audit log: see who changed what and when.",
      "Admin → Settings: change the pending hold time, the pending-request limit and invite-link expiry.",
    ],
    link: { href: "/admin/moderation", label: "Reports & reviews" },
  },
];
