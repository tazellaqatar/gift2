# POS counter app: install and go-live checklist

This is the vendor-facing runbook for the installable cashier screen at
`/counter`. The vendor downloads it from the dashboard (Redeem → **Download
counter app**), or opens `/counter` directly.

The counter app is not a second product and not a second account. It is the
same redemption screen, installed on the device at the counter, with no
dashboard chrome, reached with a 5-digit employee code instead of an email and
password.

## 1. How sign-in works

| Who | What they do |
|---|---|
| Owner / manager | Invites the employee in **Staff**, then sets a **5-digit counter code** on that person's row. Only owners and managers can see or change it. |
| Employee | Installs the app, types the code, and lands on the redeem screen. No email or password on the tablet. |
| Counter device | Stays signed in for **one shift (12 hours)**. After that, or after **Sign out**, the code is required again. |

The code resolves to the employee's existing Tazella account and vendor
membership, so a redemption is still attributed to a real person. Only a keyed
hash of the code is stored.

Wrong codes: **5 attempts per device per 15 minutes**, then the device is asked
to wait. A manager's own dashboard login is unaffected.

## 2. Install

Open `/counter` on the device. The install panel shows the steps for that
device; the **Install app** button reopens it.

| Device | Steps |
|---|---|
| iPhone / iPad | Open `/counter` in **Safari** → Share → **Add to Home Screen** → Add |
| Android | Open `/counter` in **Chrome** → menu → **Install app** (or Add to Home screen) |
| Desktop | Use the install icon in the address bar (Chrome or Edge), or the **Install app** button |

The installed app opens on the code screen, full screen, with `Tazella Counter`
on the home screen.

## 3. Go-live verification (Tazella side)

- [ ] An owner sets a 5-digit code for a `redemption_staff` teammate in Staff; a
      second employee cannot be given the same code.
- [ ] The employee signs in on `/counter` with the code and reaches
      `/counter/redeem`, with their name and the business in the header.
- [ ] The code screen rejects 4 digits, letters and a wrong code with a generic
      message; after 5 wrong tries the device asks the employee to wait 15
      minutes.
- [ ] The employee cannot reveal or change their own code; removing it in Staff
      signs the device out at the end of its current shift (or after Sign out).
- [ ] A redemption recorded in the counter app appears in the dashboard with the
      employee's name, and the confirmation shows the reference and remaining
      balance without leaving `/counter`.
- [ ] After 12 hours (or Sign out) the device returns to the code screen.
- [ ] Install works on iOS Safari, Android Chrome and desktop Chrome; the app
      opens without browser bars.
- [ ] Wake lock keeps the tablet awake while the page is open.
- [ ] Airplane mode shows **No connection** and no balance; nothing is charged.
- [ ] The dashboard's Redeem page still works unchanged, and its **Download
      counter app** button opens `/counter` in a new tab.

## 4. Limits to state honestly

- **No offline redemption.** The service worker caches nothing, because a stale
  balance could allow a second redemption.
- **Amounts, not line items.** The redemption records an amount (or sessions);
  the POS stays the system of record for what was sold. Put the POS order number
  in the note field.
- **No cashier-side void yet.** A wrong amount is corrected by Tazella support
  with the redemption reference.
- **A code is a shift credential, not a password.** It is never shown again
  after it is saved, and it cannot be used on the dashboard.
- **Wake lock is best-effort.** Unsupported browsers fall back to the device's
  own display timeout.

## 5. Database

The counter code feature is added by
`supabase/migrations/0192_cashier_counter_codes.sql` (columns on
`vendor_members`, a keyed hash, and four RPCs). It must be applied before the
Staff screen or `/counter` will work.
