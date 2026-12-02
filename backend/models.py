from datetime import datetime

from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship

from database import Base


# ==================================================
# USER
# ==================================================

class User(Base):
    __tablename__ = "users"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    username = Column(
        String(100),
        unique=True,
        nullable=False,
        index=True
    )

    voter_id = Column(
    String(30),
    unique=True,
    nullable=True,
    index=True
    )

    password_hash = Column(
        String,
        nullable=False
    )

    role = Column(
        String(20),
        nullable=False,
        default="VOTER"
    )

    created_at = Column(
        DateTime,
        nullable=False,
        default=datetime.utcnow    )

    votes = relationship(
        "Vote",
        back_populates="voter",
        cascade="all, delete-orphan"
    )


# ==================================================
# STATE
# ==================================================

class State(Base):
    __tablename__ = "states"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    name = Column(
        String(100),
        unique=True,
        nullable=False,
        index=True
    )

    constituencies = relationship(
        "Constituency",
        back_populates="state",
        cascade="all, delete-orphan"
    )

    elections = relationship(
        "Election",
        back_populates="state"
    )


# ==================================================
# CONSTITUENCY
# ==================================================

class Constituency(Base):
    __tablename__ = "constituencies"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    name = Column(
        String(150),
        nullable=False
    )

    state_id = Column(
        Integer,
        ForeignKey(
            "states.id",
            ondelete="CASCADE"
        ),
        nullable=False,
        index=True
    )

    state = relationship(
        "State",
        back_populates="constituencies"
    )

    elections = relationship(
        "Election",
        back_populates="constituency"
    )

    __table_args__ = (
        UniqueConstraint(
            "name",
            "state_id",
            name="uq_constituency_state"
        ),
    )


# ==================================================
# POLITICAL PARTY
# ==================================================

class Party(Base):
    __tablename__ = "parties"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    name = Column(
        String(150),
        unique=True,
        nullable=False,
        index=True
    )

    abbreviation = Column(
        String(20),
        unique=True,
        nullable=False,
        index=True
    )

    candidates = relationship(
        "Candidate",
        back_populates="party"
    )


# ==================================================
# ELECTION
# ==================================================

class Election(Base):
    __tablename__ = "elections"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    title = Column(
        String(200),
        nullable=False
    )

    description = Column(
        String(500),
        nullable=True
    )

    state_id = Column(
        Integer,
        ForeignKey(
            "states.id",
            ondelete="RESTRICT"
        ),
        nullable=False,
        index=True
    )

    constituency_id = Column(
        Integer,
        ForeignKey(
            "constituencies.id",
            ondelete="RESTRICT"
        ),
        nullable=False,
        index=True
    )

    start_time = Column(
        DateTime,
        nullable=False
    )

    end_time = Column(
        DateTime,
        nullable=False
    )

    status = Column(
        String(20),
        nullable=False,
        default="UPCOMING",
        index=True
    )

    created_at = Column(
        DateTime,
        nullable=False,
        default=datetime.utcnow
    )

    state = relationship(
        "State",
        back_populates="elections"
    )

    constituency = relationship(
        "Constituency",
        back_populates="elections"
    )

    candidates = relationship(
        "Candidate",
        back_populates="election",
        cascade="all, delete-orphan"
    )

    votes = relationship(
        "Vote",
        back_populates="election",
        cascade="all, delete-orphan"
    )


# ==================================================
# CANDIDATE
# ==================================================

class Candidate(Base):
    __tablename__ = "candidates"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    name = Column(
        String(150),
        nullable=False
    )

    election_id = Column(
        Integer,
        ForeignKey(
            "elections.id",
            ondelete="CASCADE"
        ),
        nullable=False,
        index=True
    )

    party_id = Column(
        Integer,
        ForeignKey(
            "parties.id",
            ondelete="RESTRICT"
        ),
        nullable=False,
        index=True
    )

    election = relationship(
        "Election",
        back_populates="candidates"
    )

    party = relationship(
        "Party",
        back_populates="candidates"
    )

    votes = relationship(
        "Vote",
        back_populates="candidate"
    )

    __table_args__ = (
        UniqueConstraint(
            "name",
            "election_id",
            name="uq_candidate_election"
        ),
    )


# ==================================================
# VOTE
# ==================================================

class Vote(Base):
    __tablename__ = "votes"

    id = Column(
        Integer,
        primary_key=True,
        index=True
    )

    election_id = Column(
        Integer,
        ForeignKey(
            "elections.id",
            ondelete="CASCADE"
        ),
        nullable=False,
        index=True
    )

    candidate_id = Column(
        Integer,
        ForeignKey(
            "candidates.id",
            ondelete="RESTRICT"
        ),
        nullable=False,
        index=True
    )

    voter_id = Column(
        Integer,
        ForeignKey(
            "users.id",
            ondelete="CASCADE"
        ),
        nullable=False,
        index=True
    )

    voted_at = Column(
        DateTime,
        nullable=False,
        default=datetime.utcnow
    )

    election = relationship(
        "Election",
        back_populates="votes"
    )

    candidate = relationship(
        "Candidate",
        back_populates="votes"
    )

    voter = relationship(
        "User",
        back_populates="votes"
    )

    # A voter can cast only one vote
    # in a particular election.
    __table_args__ = (
        UniqueConstraint(
            "election_id",
            "voter_id",
            name="uq_voter_election"
        ),
    )
