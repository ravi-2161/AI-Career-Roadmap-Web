import argparse

from backend.app.services.auth import bootstrap_super_admin


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Grant the initial super-admin role to one existing Firebase Auth user."
    )
    parser.add_argument("uid", help="Firebase Authentication UID")
    args = parser.parse_args()

    confirm = input(
        f"Grant super-admin access to Firebase UID {args.uid!r}? Type 'yes' to continue: "
    )
    if confirm != "yes":
        raise SystemExit("Bootstrap cancelled.")

    bootstrap_super_admin(args.uid)
    print("Super-admin role assigned. The user must sign in again to refresh their claims.")


if __name__ == "__main__":
    main()
