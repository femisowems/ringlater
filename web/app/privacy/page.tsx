export const metadata = { title: "Privacy — RingLater" };
export default function Privacy() {
  return (
    <main style={{ maxWidth: 720, margin: "0 auto", padding: "48px 20px", lineHeight: 1.6 }}>
      <h1>RingLater Privacy Policy</h1>
      <p>RingLater is operated by StarterDev. This policy covers ringlater.starterdev.com, the RingLater Chrome extension, the website embed, and the WordPress plugin.</p>
      <h2>What we collect</h2>
      <p>When you book a callback, we store the phone number being called, the chosen time, the optional reason and details you enter, and — only if you provide them — your name, mobile number, or email. Manage-link tokens are stored only as hashes. Receipts expire 7 days after the scheduled time.</p>
      <h2>What we do not collect</h2>
      <p>No advertising trackers, no sale of data, and no interception of emergency numbers. Extension receipts stay in your browser unless you create a hosted manage link.</p>
      <h2>Texts and email</h2>
      <p>Automatic SMS or email is sent only with explicit consent and only when a provider is configured; reply STOP to opt out of texts.</p>
      <h2>Contact</h2>
      <p>Questions: femi@starterdev.com. See also our <a href="/terms">terms</a>.</p>
    </main>
  );
}
