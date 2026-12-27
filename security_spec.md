# UMMAH CONNECT Security Specification

## Data Invariants
1. User accounts (`/users/{uid}`) and digital wallets (`/studentWallets/{uid}`) are keyed strictly by Firebase Auth `uid`, preventing duplicate records.
2. Newly created digital wallets MUST start at `balance == 0`, `totalDeposited == 0`, and `totalSpent == 0`.
3. Non-admin users cannot escalate their `role` or self-credit their wallet balance.
4. Admin privileges require `request.auth.token.email_verified == true` and membership in either the bootstrapped admin email list (`abuahmadpos@gmail.com`) or `/admins/{uid}`.
5. Active Firestore security rules live in `firestore.rules`.
