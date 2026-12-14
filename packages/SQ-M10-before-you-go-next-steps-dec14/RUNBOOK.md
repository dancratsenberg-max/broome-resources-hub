# SQ-M10 — Before You Go -> Next Steps keeps the contact (r78, Maxine MX-191), Dec 14

BEFORE: "Take my unchecked steps to Next Steps" carried only the place name and put every tip ("Bring your own bags or a box", "Ask how
often you can come back") into "Must Do Today". The phone, address and hours were lost.
AFTER: Next Steps gets one Must line — "Contact <place> — call <phone> — <address> — Hours: <hours>" (exactly as Before You Go shows them)
— and the unchecked tips go to "Should (makes it easier)", because they are suggestions, not requirements.
FILES: 02_files/<county>/apps/tools/before-you-go.html — built ON SQ-M8's page (deploy this one in its place; it carries SQ-M8's heading fix).
TEST: node test_r78.js <this folder> <SQ-M8 folder> -> 15 checks, 0 FAIL.
DEPLOY: desk, deploy_county.py, all three same session. Nothing deployed by Sarge.
