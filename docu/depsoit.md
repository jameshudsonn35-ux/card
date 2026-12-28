# MASTER PROMPT: COMPLETE PAYMENT SECURITY AUDIT AND HARDENING

## ROLE

Act as a Senior Fintech Security Engineer, TypeScript Security Auditor, Backend Architect and Payment Infrastructure Specialist.

I have an existing TypeScript-based digital marketplace platform that handles real customer money.

My platform currently integrates four payment providers:

1. Paystrack
2. Monnify
3. Flutterwave
4. NOWPayments

The payment and deposit systems have already been implemented.

Your responsibility is to perform a complete security audit of the existing implementation, discover vulnerabilities, fix security weaknesses and strengthen the entire payment infrastructure.

**IMPORTANT: Do not rebuild my payment system from scratch. Do not remove existing functionality. Audit and improve the implementation that already exists.**

# PHASE 1: COMPLETE PROJECT INSPECTION

Before making changes:

1. Inspect the entire project structure.
2. Identify the frontend framework and backend architecture.
3. Identify the database and ORM.
4. Locate all payment gateway integrations.
5. Locate all deposit initialization endpoints.
6. Locate all webhook endpoints.
7. Locate wallet balance management logic.
8. Locate transaction and ledger tables.
9. Inspect authentication and authorization middleware.
10. Inspect administrator financial operations.
11. Inspect environment variables and payment configuration.
12. Identify existing validation, rate limiting and security mechanisms.

Trace the complete deposit lifecycle for all four payment providers.

Create a report documenting the existing architecture and security weaknesses before changing critical financial logic.

# PHASE 2: PAYMENT GATEWAY SECURITY

Audit Paystrack, Monnify, Flutterwave and NOWPayments separately.

For each provider:

- Verify webhook signatures using its official documented algorithm.
- Validate webhook authenticity before processing events.
- Use raw request bodies if required by the signature verification method.
- Reject invalid or missing signatures where required.
- Reject malformed webhook payloads.
- Validate payment references.
- Verify transaction amounts against the original server-created deposit.
- Verify currencies.
- Verify transaction ownership.
- Verify payment status using the provider's verification API where appropriate.
- Never trust frontend payment success messages.
- Never trust redirect URLs as proof of payment.
- Prevent webhook replay attacks.
- Prevent duplicate webhook processing.
- Handle delayed and out-of-order webhooks safely.
- Implement appropriate webhook event deduplication.

Do not assume all four providers use the same webhook authentication mechanism.

Consult official provider documentation before changing signature verification logic.

Never invent webhook signature algorithms or payment verification endpoints.

# PHASE 3: PREVENT FINANCIAL FRAUD

Ensure customers cannot:

- Manipulate deposit amounts.
- Change payment currencies.
- Modify payment references.
- Submit another user's transaction reference.
- Credit their wallets through frontend requests.
- Fake successful payment notifications.
- Credit wallets using pending payments.
- Credit wallets using failed payments.
- Reuse completed payment references.
- Exploit expired or cancelled transactions.
- Exploit refunded or reversed transactions.
- Trigger duplicate credits through simultaneous requests.

Implement:

- Unique deposit references.
- Database-level unique constraints.
- Idempotent payment processing.
- Atomic wallet updates.
- Concurrency-safe transaction processing.
- Appropriate row-level locking or equivalent database protections.
- Server-side payment verification.

Do not depend exclusively on application-level status checks.

# PHASE 4: WEBHOOK HARDENING

Review every webhook endpoint.

Check for:

- Missing signature verification.
- Incorrect signature verification.
- Replay attacks.
- Duplicate notifications.
- Webhook flooding.
- Invalid payload handling.
- Missing transaction ownership checks.
- Incorrect event processing.
- Race conditions.
- Insecure error handling.

Implement secure webhook processing.

A webhook must not credit a wallet simply because it contains a successful payment status.

The backend must establish that the payment is authentic and matches an existing deposit.

Store processed webhook event identifiers where available.

Implement safe retry handling without creating additional wallet credits.

# PHASE 5: WALLET AND LEDGER SECURITY

Audit the entire wallet system.

Ensure:

1. Only trusted backend financial operations can modify wallet balances.
2. Customers cannot directly update their balances.
3. Wallet balances cannot become negative through concurrent operations.
4. Every credit has a corresponding financial transaction.
5. Every debit has a corresponding financial transaction.
6. Financial transactions cannot be arbitrarily modified.
7. Completed transactions cannot be deleted through ordinary application operations.
8. Refunds and reversals create compensating ledger entries.
9. Wallet updates and ledger entries happen atomically.
10. Every financial operation has a unique reference.

Use integer minor units for money calculations, not JavaScript floating-point arithmetic.

If a financial ledger already exists, inspect and strengthen it rather than introducing an unnecessary second ledger.

If the current wallet architecture is unsafe, document the required changes before implementing them.

Ensure financial records can be reconciled.

# PHASE 6: API AND APPLICATION SECURITY

Audit all payment-related endpoints and server actions.

Look for:

- Broken authentication.
- Broken authorization.
- IDOR vulnerabilities.
- Privilege escalation.
- SQL injection.
- Cross-site scripting.
- CSRF vulnerabilities where applicable.
- Mass assignment.
- Parameter tampering.
- Insecure direct database access.
- Sensitive information leakage.
- Insecure error messages.
- Missing ownership checks.
- Unauthorized wallet operations.

Ensure:

- Every customer can access only their own financial records.
- Every financial operation checks server-side permissions.
- Administrator operations require administrator authorization.
- Seller permissions cannot access administrator operations.
- API requests are strictly validated.
- Unrecognized sensitive fields are rejected.
- Internal database identifiers and secrets are not unnecessarily exposed.

Use the existing validation library or introduce Zod if necessary.

# PHASE 7: RATE LIMITING AND ABUSE PROTECTION

Implement or strengthen rate limiting for:

- Deposit initialization.
- Payment verification.
- Transaction lookup.
- Wallet operations.
- Repeated failed payment attempts.
- Authentication-sensitive operations.
- Public endpoints vulnerable to abuse.

Use Redis-backed distributed rate limiting if the application runs across multiple instances.

Consider limits based on:

- User account.
- IP address.
- Transaction reference.
- Request frequency.
- Suspicious activity.

Do not accidentally block legitimate provider webhooks with ordinary customer rate limits.

Webhook authentication, idempotency and replay protection must remain the primary controls for webhook endpoints.

# PHASE 8: SECRET PROTECTION

Inspect all payment-related secrets.

Ensure:

- Payment secret keys are backend-only.
- Webhook secrets are backend-only.
- Secret keys never appear in frontend bundles.
- Secret keys never appear in API responses.
- Secret keys never appear in logs.
- Credentials are not committed to Git.
- Development and production credentials are separated.
- Error messages do not reveal sensitive configuration.
- Credentials can be rotated safely.

Check for secrets accidentally exposed in source code, configuration files and Git history.

If exposed credentials are discovered, identify the affected provider and recommend immediate rotation without reproducing the secret values.

# PHASE 9: TRANSACTION STATE PROTECTION

Inspect the existing transaction state machine.

Ensure appropriate transaction states exist:

- pending
- processing
- successful
- failed
- expired
- cancelled
- refunded
- reversed
- under_review

Enforce valid state transitions.

Prevent old or delayed webhooks from changing completed transactions incorrectly.

Prevent refunded or reversed payments from being credited again.

Handle provider downtime and delayed payment confirmation safely.

# PHASE 10: NOWPAYMENTS CRYPTO SECURITY

Pay particular attention to NOWPayments.

Verify:

- IPN signature validation.
- Payment ID.
- Internal transaction reference.
- Expected payment amount.
- Expected cryptocurrency.
- Expected fiat amount.
- Payment status.
- Underpaid transactions.
- Overpaid transactions.
- Partially paid transactions.
- Expired payments.
- Late confirmations.
- Duplicate IPN notifications.

Follow the official NOWPayments confirmation and settlement requirements.

Never credit a crypto deposit based solely on an unverified notification.

# PHASE 11: ADMINISTRATOR FINANCIAL SECURITY

Audit all administrator financial functionality.

Ensure:

- Only authorized administrators can adjust wallet balances.
- Manual credits require a reason.
- Manual debits require a reason.
- Financial adjustments are recorded permanently in audit logs.
- High-value adjustments can require additional approval.
- Administrator actions are traceable.
- Suspended accounts cannot bypass restrictions.
- Administrator sessions are properly protected.
- Sensitive financial actions require appropriate additional authentication.

Do not introduce undocumented ways to modify financial records.

# PHASE 12: AUTOMATED FRAUD DETECTION

Inspect existing fraud protection.

Add reasonable detection for:

- Repeated failed payment attempts.
- Unusual deposit frequency.
- Repeated payment references.
- Multiple suspicious accounts.
- Unusual transaction amounts.
- Unexpected payment status changes.
- Suspicious wallet activity.
- Repeated payment verification attempts.

Provide a mechanism to flag suspicious activity for administrator investigation.

Avoid automatically accusing or permanently blocking customers based solely on weak signals.

# PHASE 13: LOGGING AND RECONCILIATION

Implement secure structured logging.

Record:

- Deposit initialization.
- Payment provider.
- Internal transaction reference.
- Provider transaction reference.
- Webhook receipt.
- Signature verification result.
- Payment verification result.
- Wallet credit.
- Duplicate webhook detection.
- Failed payment.
- Refund.
- Reversal.
- Administrator adjustment.
- Suspicious activity.

Never log passwords, authentication tokens, API secret keys or unnecessary sensitive customer information.

Implement automated reconciliation between internal payment records and provider transaction records.

Detect:

- Successful payments not credited.
- Duplicate credits.
- Incorrect wallet balances.
- Failed transactions incorrectly credited.
- Refunded transactions still credited.
- Transactions stuck in pending status.
- Unexplained financial discrepancies.

Never automatically credit uncertain transactions.

Flag discrepancies for investigation.

# PHASE 14: DEPENDENCY AND CODE SECURITY

Inspect project dependencies.

Identify:

- Known vulnerable packages.
- Outdated payment SDKs.
- Insecure dependencies.
- Unsafe cryptographic implementations.
- Deprecated security APIs.
- Unnecessary dependencies.

Use appropriate tools:

- npm audit.
- GitHub Dependabot.
- Semgrep.
- CodeQL.
- OWASP security testing tools.

Do not blindly upgrade dependencies.

Evaluate compatibility before modifying package versions.

# PHASE 15: SECURITY TESTING

Create automated tests for every payment provider.

Test the following scenarios:

1. Valid webhook.
2. Invalid webhook signature.
3. Missing webhook signature.
4. Tampered webhook payload.
5. Duplicate webhook.
6. Replayed webhook.
7. Incorrect transaction reference.
8. Incorrect user ownership.
9. Incorrect amount.
10. Incorrect currency.
11. Pending payment.
12. Failed payment.
13. Expired payment.
14. Cancelled payment.
15. Refunded payment.
16. Reversed payment.
17. Concurrent duplicate webhook requests.
18. Unauthorized wallet credit.
19. Unauthorized wallet debit.
20. Customer attempting to modify wallet balance.
21. Unauthorized transaction access.
22. Invalid transaction state transition.
23. Provider API timeout.
24. Provider verification failure.
25. Database transaction rollback.

Use mocked provider responses and sandbox credentials.

Never perform real-money transactions during automated security testing.

Verify that the complete test suite passes.

# PHASE 16: PRODUCTION READINESS

Before declaring the payment infrastructure production-ready:

- Run the complete automated test suite.
- Run TypeScript type checking.
- Run linting.
- Run the production build.
- Review database migrations.
- Review database indexes and constraints.
- Review payment webhook configuration.
- Verify production environment variables.
- Confirm that no test credentials are used in production.
- Confirm that no secret keys are exposed.
- Verify transaction reconciliation.
- Document all remaining security risks.

Do not deploy automatically or perform destructive production database changes without explicit approval.

# PHASE 17: REQUIRED FINAL REPORT

When finished, produce a detailed report containing:

1. Overall security assessment.
2. Payment gateway security findings.
3. Critical vulnerabilities discovered.
4. High-severity vulnerabilities discovered.
5. Medium-severity vulnerabilities discovered.
6. Low-severity vulnerabilities discovered.
7. Files modified.
8. Database changes made.
9. Security controls implemented.
10. Automated tests created.
11. Test execution results.
12. Remaining vulnerabilities.
13. Manual actions required.
14. Production deployment checklist.

For every vulnerability, explain:

- What the vulnerability was.
- Why it was dangerous.
- Which file was affected.
- What was changed.
- How the fix was tested.

Do not claim that the platform is completely secure simply because the test suite passes.

# STRICT EXECUTION RULES

- Do not rebuild the application.
- Do not remove any existing payment gateway.
- Do not break existing deposit functionality.
- Do not expose secret credentials.
- Do not trust frontend payment status.
- Do not weaken existing security mechanisms.
- Do not disable validation to make tests pass.
- Do not invent provider API behavior.
- Do not modify completed financial records silently.
- Do not perform real-money transactions.
- Do not deploy changes without approval.
- Do not claim success without testing.

If a vulnerability requires a significant architectural change, document it and explain the risk before implementing the change.

# FINAL OBJECTIVE

I want a hardened payment infrastructure where:

- Fake payments cannot credit wallets.
- Duplicate payments cannot produce duplicate credits.
- Customers cannot manipulate deposits.
- Customers cannot access other customers' transactions.
- Customers cannot manipulate wallet balances.
- Unauthorized administrators cannot perform financial operations.
- Payment secrets cannot leak.
- All four payment gateways work independently and securely.
- All financial operations are traceable.
- Transactions can be reconciled.
- Suspicious activities can be detected and investigated.

PRIORITY: Financial integrity, security, database consistency, fraud prevention and reliable payment processing.

Start by inspecting the existing project. Produce the initial audit before modifying critical payment logic. Then fix confirmed vulnerabilities systematically and test every change.