# Production authentication handoff

The public review is a demo, not a production admin. This source copy intentionally blocks hosted sign-in. A hosted static build is not a backup authentication system.

Connect the team's approved identity provider and require a server-validated session and Admin role for every protected operation. Validate and enforce MFA through that provider, not with a setting or generated code in the browser. Confirm which factors the team will actually support before exposing enrollment controls: authenticator app, email, and SMS were discussed. Account recovery, provider-side throttling and expired/replayed challenge handling need integration testing before release.

The real notification sender, support routing and escalation are separate integrations. No email/SMS delivery is implied by the demo.
