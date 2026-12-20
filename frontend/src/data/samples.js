/**
 * Clearly labeled sample client requests for quick evaluation and testing.
 */
export const SAMPLE_REQUESTS = [
  {
    id: "vague-mobile",
    label: "Vague & Contradictory App Request",
    tag: "Great for testing ambiguity",
    text: `Hi, we need a super modern mobile app for neighborhood dog walkers that feels clean and fast like Uber. Users must be able to pay with Stripe and see live GPS walks on a map.

It needs to work completely offline in parks with zero internet, while also syncing live video and location updates to pet owners in real time. We want it launched ASAP (ideally within 2 weeks) on a tight startup budget, and it should scale to millions of users later.`,
  },
  {
    id: "clear-portal",
    label: "Clear Clinic Booking Portal",
    tag: "Structured SaaS request",
    text: `We run a 3-location dental clinic and need a web-based patient booking portal. Patients should be able to view open appointment slots by clinic location, book a visit without creating a password using email verification, and receive automated SMS reminders 24 hours before their appointment.

Staff members need an admin dashboard to view daily schedules, mark appointments as completed or canceled, and export weekly attendance reports as CSV. We already have a Twilio account for SMS and want the portal hosted on a standard cloud platform.`,
  },
  {
    id: "ambiguous-ecommerce",
    label: "Incomplete Marketplace Brief",
    tag: "Missing key decisions",
    text: `Looking to build an online marketplace where local artisans can sell handmade ceramics and textiles. Vendors should have their own shop pages and shoppers can filter by category and price. We'll need cart, checkout, and order tracking, plus some kind of review system and admin moderation. Let us know how soon we can start.`,
  },
];
