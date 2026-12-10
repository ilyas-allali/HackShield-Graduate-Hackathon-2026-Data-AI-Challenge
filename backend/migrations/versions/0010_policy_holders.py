"""Which customer holds each policy, so customers can only claim on their own."""

from alembic import op

revision = "0010"
down_revision = "0009"


def upgrade():
    op.execute("""
    CREATE TABLE portal_policy_holders (
      policy_id varchar PRIMARY KEY,
      customer varchar NOT NULL REFERENCES portal_accounts(username)
    );
    CREATE INDEX ix_portal_policy_holders_customer ON portal_policy_holders(customer);
    """)


def downgrade():
    op.execute("DROP TABLE portal_policy_holders")
