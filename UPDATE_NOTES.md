# Update — LHG design (look only) — 27 Nov

Wheels now looks like LHG Journey. Nothing about how it works was changed (completion, rewards, rules, database are all the same).

**New files:** tailwind-colors.js · components/Toast.js · components/Providers.js · components/ui.js · components/Shell.js · lib/errors.js
**Replaced files:** tailwind.config.js · app/globals.css · app/layout.js · public/manifest.json · components/Icons.js · components/AuthGate.js · app/page.js · app/login/page.js · app/dashboard/page.js · app/dashboard/[month]/page.js · app/rewards/page.js (+ the 3 report pages) · app/people/page.js · app/new-log/page.js · app/log/[id]/page.js
**DELETE this file:** components/NavDrawer.js (replaced by the left tabs / bottom bar in Shell.js)

What you will see: left tabs on tablet/computer (New log is now a tab), bottom bar on phone with a raised New log button, ALL CAPS kept, hand-drawn icons, pop-up messages instead of browser alerts, "Are you sure?" pop-ups for Reopen and Delete, Reports show "N of M logs completed" (no bonus wording), To Delivery rows are tighter.

---

# LHG Wheels — update: follows the LHG structure (users by tick, names by rule)

Install this as Part D of `GO_LIVE.md` in the LHG Journey package (run migration 13 first).

| File | What changed |
|---|---|
| `components/CrewSelect.js` | NEW. Crew boxes list people by the Journey rules (Driver = Logistics, Foreman = Warehouse, Loader = Officer); older manual entries by their Wheels role; people already on the log hidden |
| `app/new-log/page.js` | Driver, Foreman 1, Foreman 2, Loader use the new crew boxes |
| `app/log/[id]/page.js` | Same when editing a log |
| `app/people/page.js` | Team Roster shows "From LHG Journey" (read-only) above older manual entries |
| `components/AuthGate.js` | "No access" message: ask Liau (access is a tick in Journey) |
| `lib/access.js` | Comment updated (logic unchanged: admin or ticked for Wheels) |
| `supabase/migration_13_journey_phase1.sql` | Copy of the shared database change, for the record (run it ONCE, from either folder) |
| `PROJECT_STATE.md` | Updated summary, including the LHG structure |

## 7 Dec 2026 - Container Tracker + new Home
- NEW: Home page (/home) = summary of dispatch logs + container tracker. Logs, Reports and Team unchanged.
- NEW: Containers (list, Add shipment, shipment page with 11 steps, files, "Open shipping line site").
- Menu: Home, Logs, Containers, Reports, Team, Log out. "New log" is now a button inside Logs.
- Power key: wheels_containers (switch on in LHG Journey - Journey package comes next). Admin always has it.
- Run "WHEELS MIGRATION 20 container tracker.sql" in Supabase once, BEFORE using the new pages.
- Shipping line links: edit lib/shippingLines.js.
- Fix: shipment files open in a viewer inside the page and download without a new tab (blank-page problem).
- Shipment page: files have one Download button only; "Checked today" removed (saving a new ETA counts as checked); QC step has its own photo upload and Verified ticks; step 4 has Permit Yes/No with several permits; all step buttons say Save; step 8 = K1 chit payment date.
- Run "WHEELS MIGRATION 21 permits and qc photos.sql" once (after 20).
- Round 4: names changed (Lorry, Lorry outbound, Container inbound); containers grouped in YEAR folders by invoice year; list cards show invoice date + ETA big; steps lock after Save (admin unlocks); "Container complete" (locks everything, admin reopens); only admin deletes; step 8 "paid by Us / Forwarder" with a reminder in step 11; step summaries show the date first in bold; files upload only in Invoice details (and QC photos in step 3).
- Run "WHEELS MIGRATION 22 locks complete customs.sql" once (after 20 and 21).
- Round 5 (containers): steps lock only when every field is filled and the done box is ticked; QC "trusted supplier, no photo needed"; cards say "Step x of y · stage" with no done-count; new Permit step (after Deposit, now 12 steps); invoice number shown beside the supplier. Run migration 23.
- Wheels fix: re-delivered DOs/errors resolve automatically when the new log is completed (database trigger + cleanup of old logs, fixes Nov 19), and DO matching ignores leading zeros. Run migration 24.
- Round 6: list cards show a small circle-line-circle progress diagram instead of "Step x of y"; the ETA is edited with "Edit ETA" in the blue card (never locks, saving counts as checked today); step 5 (ETA step) now holds free days only. No SQL this round.
- Round 6b: step "ETA & free days" renamed "D&D free time"; fields are Demurrage (Inside port days) and Detention (Outside port days).
- Round 7: "Clear ETA" (back to not known); permit expiry date(s) shown small on each container card.
