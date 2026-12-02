from datetime import datetime, timedelta, timezone
import os

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
from jose import JWTError, jwt
from passlib.context import CryptContext
from pydantic import BaseModel
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

import secrets
import models

from database import Base, engine, get_db
from seed_data import STATE_CONSTITUENCIES

from dotenv import load_dotenv

load_dotenv()

Base.metadata.create_all(bind=engine)


# ==================================================
# APPLICATION
# ==================================================

app = FastAPI(
    title="Cloud-Native Election Platform API",
    version="1.0.0"
)


# ==================================================
# CORS
# ==================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==================================================
# AUTHENTICATION CONFIGURATION
# ==================================================


SECRET_KEY = os.getenv("JWT_SECRET")

if not SECRET_KEY:
    raise RuntimeError("JWT_SECRET environment variable is not configured")

ALGORITHM = "HS256"

ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 8

pwd_context = CryptContext(
    schemes=["bcrypt"],
    deprecated="auto"
)


# ==================================================
# INDIAN STATES
# ==================================================

INDIAN_STATES = [
    "Andhra Pradesh",
    "Arunachal Pradesh",
    "Assam",
    "Bihar",
    "Chhattisgarh",
    "Goa",
    "Gujarat",
    "Haryana",
    "Himachal Pradesh",
    "Jharkhand",
    "Karnataka",
    "Kerala",
    "Madhya Pradesh",
    "Maharashtra",
    "Manipur",
    "Meghalaya",
    "Mizoram",
    "Nagaland",
    "Odisha",
    "Punjab",
    "Rajasthan",
    "Sikkim",
    "Tamil Nadu",
    "Telangana",
    "Tripura",
    "Uttar Pradesh",
    "Uttarakhand",
    "West Bengal",
]

# ==================================================
# SEED INDIAN STATES
# ==================================================

def seed_indian_states_and_constituencies():
    db = Session(bind=engine)

    try:
        # =====================================================
        # 1. CREATE ALL STATES
        # =====================================================

        existing_states = {
            state.name: state
            for state in db.query(models.State).all()
        }

        for state_name in STATE_CONSTITUENCIES.keys():

            if state_name not in existing_states:
                state = models.State(name=state_name)
                db.add(state)
                db.flush()

                existing_states[state_name] = state

        db.commit()

        # =====================================================
        # 2. CREATE CONSTITUENCIES FOR EACH STATE
        # =====================================================

        for state_name, constituency_names in STATE_CONSTITUENCIES.items():

            state = db.query(models.State).filter(
                models.State.name == state_name
            ).first()

            if not state:
                continue

            existing_constituencies = {
                constituency.name
                for constituency in db.query(
                    models.Constituency
                ).filter(
                    models.Constituency.state_id == state.id
                ).all()
            }

            for constituency_name in constituency_names:

                if constituency_name not in existing_constituencies:

                    constituency = models.Constituency(
                        name=constituency_name,
                        state_id=state.id
                    )

                    db.add(constituency)

        db.commit()

        print("==========================================")
        print("States and constituencies seeded successfully")
        print("==========================================")

    except Exception as e:

        db.rollback()

        print("Error while seeding:")
        print(e)

    finally:

        db.close()


seed_indian_states_and_constituencies()

# ==================================================
# PYDANTIC MODELS
# ==================================================

class RegisterRequest(BaseModel):
    name: str
    username: str
    password: str

class AdminCreateRequest(BaseModel):
    username: str
    password: str

class LoginRequest(BaseModel):
    username: str
    password: str


class StateRequest(BaseModel):
    name: str


class PartyRequest(BaseModel):
    name: str
    abbreviation: str


class ConstituencyRequest(BaseModel):
    name: str
    state_id: int


class ElectionRequest(BaseModel):
    title: str
    description: str | None = None
    state_id: int
    constituency_id: int
    start_time: datetime
    end_time: datetime


class ElectionUpdateRequest(BaseModel):
    title: str | None = None
    description: str | None = None
    start_time: datetime | None = None
    end_time: datetime | None = None
    status: str | None = None


class CandidateRequest(BaseModel):
    name: str
    party_id: int


class VoteRequest(BaseModel):
    candidate_id: int


# ==================================================
# PASSWORD HELPERS
# ==================================================

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def generate_voter_id(name: str, db: Session) -> str:
    cleaned_name = "".join(
        character for character in name.upper()
        if character.isalpha()
    )

    prefix = (cleaned_name[:4] if cleaned_name else "VOTE").ljust(4, "X")

    while True:
        number = secrets.randbelow(10000)
        voter_id = f"VI{prefix}{number:04d}"

        existing = (
            db.query(models.User)
            .filter(models.User.voter_id == voter_id)
            .first()
        )

        if not existing:
            return voter_id

def verify_password(
    plain_password: str,
    password_hash: str
) -> bool:
    return pwd_context.verify(
        plain_password,
        password_hash
    )

# ==================================================
# JWT HELPERS
# ==================================================

def create_access_token(
    user_id: int,
    role: str
) -> str:

    expire = datetime.now(timezone.utc) + timedelta(
        minutes=ACCESS_TOKEN_EXPIRE_MINUTES
    )

    payload = {
        "sub": str(user_id),
        "role": role,
        "exp": expire
    }

    return jwt.encode(
        payload,
        SECRET_KEY,
        algorithm=ALGORITHM
    )


# ==================================================
# OAUTH2 TOKEN DEPENDENCY
# ==================================================

oauth2_scheme = OAuth2PasswordBearer(
    tokenUrl="/auth/login"
)


def current_user(
    token: str = Depends(oauth2_scheme),
    db: Session = Depends(get_db)
):

    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Invalid or expired authentication token",
        headers={
            "WWW-Authenticate": "Bearer"
        }
    )

    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        user_id = payload.get("sub")

        if user_id is None:
            raise credentials_exception

        user_id = int(user_id)

    except (JWTError, ValueError):
        raise credentials_exception

    user = db.query(models.User).filter(
        models.User.id == user_id
    ).first()

    if user is None:
        raise credentials_exception

    return user


def admin_required(
    user: models.User = Depends(current_user)
):

    if user.role != "ADMIN":
        raise HTTPException(
            status_code=403,
            detail="Administrator access required"
        )

    return user


# ==================================================
# HEALTH
# ==================================================

@app.get("/health")
def health():

    return {
        "status": "healthy",
        "service": "cloud-vote-backend"
    }


# ==================================================
# AUTH - REGISTER
# ==================================================

@app.post("/auth/register")
def register(
    request: RegisterRequest,
    db: Session = Depends(get_db)
):

    name = request.name.strip()
    username = request.username.strip()

    if len(name) < 2:
        raise HTTPException(
            status_code=400,
            detail="Name must contain at least 2 characters"
        )

    if len(username) < 3:
        raise HTTPException(
            status_code=400,
            detail="Username must contain at least 3 characters"
        )

    if len(request.password) < 6:
        raise HTTPException(
            status_code=400,
            detail="Password must contain at least 6 characters"
        )

    existing_user = db.query(models.User).filter(
        models.User.username == username
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Username already exists"
        )

    voter_id = generate_voter_id(name, db)

    user = models.User(
        username=username,
        voter_id=voter_id,
        password_hash=hash_password(request.password),
        role="VOTER"
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    return {
        "message": "Voter account created successfully",
        "username": user.username,
        "voter_id": user.voter_id,
        "role": user.role
    }

# ==================================================
# AUTH - CREATE ADMINISTRATOR
# ==================================================

@app.post("/auth/admin/create")
def create_administrator(
    request: AdminCreateRequest,
    db: Session = Depends(get_db),
    _: models.User = Depends(admin_required)
):

    username = request.username.strip()

    # ------------------------------
    # VALIDATE USERNAME
    # ------------------------------

    if len(username) < 3:
        raise HTTPException(
            status_code=400,
            detail="Username must contain at least 3 characters"
        )

    # ------------------------------
    # VALIDATE PASSWORD
    # ------------------------------

    if len(request.password) < 6:
        raise HTTPException(
            status_code=400,
            detail="Password must contain at least 6 characters"
        )

    # ------------------------------
    # CHECK EXISTING USER
    # ------------------------------

    existing_user = db.query(
        models.User
    ).filter(
        models.User.username == username
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Username already exists"
        )

    # ------------------------------
    # CREATE ADMIN
    # ------------------------------

    admin = models.User(
        username=username,
        password_hash=hash_password(request.password),
        role="ADMIN"
    )

    db.add(admin)

    try:
        db.commit()
        db.refresh(admin)

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Username already exists"
        )

    return {
        "message": "Administrator account created successfully",
        "id": admin.id,
        "username": admin.username,
        "role": admin.role
    }


# ==================================================
# ADMIN - ACCOUNT MANAGEMENT
# ==================================================

PRIMARY_ADMIN_USERNAME = "srishti.admin"


@app.get("/admin/users")
def get_admin_users(
    db: Session = Depends(get_db),
    _: models.User = Depends(admin_required)
):
    admins = (
        db.query(models.User)
        .filter(models.User.role == "ADMIN")
        .order_by(models.User.id.asc())
        .all()
    )

    return [
        {
            "id": admin.id,
            "username": admin.username,
            "role": admin.role,
            "is_primary_admin": admin.username == PRIMARY_ADMIN_USERNAME,
            "created_at": admin.created_at,
        }
        for admin in admins
    ]


@app.delete("/admin/users/{user_id}")
def delete_admin_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_admin: models.User = Depends(admin_required)
):
    admin = (
        db.query(models.User)
        .filter(
            models.User.id == user_id,
            models.User.role == "ADMIN"
        )
        .first()
    )

    if not admin:
        raise HTTPException(
            status_code=404,
            detail="Administrator not found"
        )

    # Primary Administrator protection
    if admin.username == PRIMARY_ADMIN_USERNAME:
        raise HTTPException(
            status_code=403,
            detail="The Primary Administrator cannot be deleted."
        )

    # Prevent self-deletion
    if admin.id == current_admin.id:
        raise HTTPException(
            status_code=403,
            detail="You cannot delete your own administrator account."
        )

    # Prevent deleting the last administrator
    admin_count = (
        db.query(models.User)
        .filter(models.User.role == "ADMIN")
        .count()
    )

    if admin_count <= 1:
        raise HTTPException(
            status_code=403,
            detail="The last administrator account cannot be deleted."
        )

    db.delete(admin)
    db.commit()

    return {
        "message": "Administrator account deleted successfully",
        "id": user_id,
        "username": admin.username
    }


# ==================================================
# AUTH - LOGIN
# ==================================================

@app.post("/auth/login")
def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):

    login_identifier = form_data.username.strip()

    # First, check username.
    # This keeps administrator login unchanged.
    user = db.query(models.User).filter(
        models.User.username == login_identifier
    ).first()

    # If no username match, check Voter ID.
    # This allows voters to log in using their generated Voter ID.
    if not user:
        user = db.query(models.User).filter(
            models.User.voter_id == login_identifier.upper()
        ).first()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Voter ID/username or password",
            headers={
                "WWW-Authenticate": "Bearer"
            }
        )

    if not verify_password(
        form_data.password,
        user.password_hash
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Voter ID/username or password",
            headers={
                "WWW-Authenticate": "Bearer"
            }
        )

    token = create_access_token(
        user.id,
        user.role
    )

    return {
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "username": user.username,
            "voter_id": user.voter_id,
            "role": user.role
        }
    }

# ==================================================
# CURRENT USER
# ==================================================

@app.get("/auth/me")
def get_me(
    user: models.User = Depends(current_user)
):

    return {
        "id": user.id,
        "username": user.username,
        "role": user.role
    }


# ==================================================
# STATES
# ==================================================

@app.get("/states")
def get_states(
    db: Session = Depends(get_db)
):

    states = db.query(models.State).order_by(
        models.State.name
    ).all()

    return [
        {
            "id": state.id,
            "name": state.name
        }
        for state in states
    ]


@app.post("/admin/states")
def create_state(
    request: StateRequest,
    db: Session = Depends(get_db),
    _: models.User = Depends(admin_required)
):

    state = models.State(
        name=request.name.strip()
    )

    db.add(state)

    try:
        db.commit()
        db.refresh(state)

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="State already exists"
        )

    return {
        "id": state.id,
        "name": state.name
    }


# ==================================================
# PARTIES
# ==================================================

@app.get("/parties")
def get_parties(
    db: Session = Depends(get_db)
):

    parties = db.query(models.Party).order_by(
        models.Party.name
    ).all()

    return [
        {
            "id": party.id,
            "name": party.name,
            "abbreviation": party.abbreviation
        }
        for party in parties
    ]


@app.post("/admin/parties")
def create_party(
    request: PartyRequest,
    db: Session = Depends(get_db),
    _: models.User = Depends(admin_required)
):

    party = models.Party(
        name=request.name.strip(),
        abbreviation=request.abbreviation.strip()
    )

    db.add(party)

    try:
        db.commit()
        db.refresh(party)

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Party name or abbreviation already exists"
        )

    return {
        "id": party.id,
        "name": party.name,
        "abbreviation": party.abbreviation
    }


# ==================================================
# CONSTITUENCIES
# ==================================================

@app.get("/states/{state_id}/constituencies")
def get_constituencies(
    state_id: int,
    db: Session = Depends(get_db)
):

    constituencies = db.query(
        models.Constituency
    ).filter(
        models.Constituency.state_id == state_id
    ).order_by(
        models.Constituency.name
    ).all()

    return [
        {
            "id": constituency.id,
            "name": constituency.name,
            "state_id": constituency.state_id
        }
        for constituency in constituencies
    ]


@app.post("/admin/constituencies")
def create_constituency(
    request: ConstituencyRequest,
    db: Session = Depends(get_db),
    _: models.User = Depends(admin_required)
):

    state = db.query(models.State).filter(
        models.State.id == request.state_id
    ).first()

    if not state:
        raise HTTPException(
            status_code=404,
            detail="State not found"
        )

    constituency = models.Constituency(
        name=request.name.strip(),
        state_id=request.state_id
    )

    db.add(constituency)

    try:
        db.commit()
        db.refresh(constituency)

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="Constituency already exists in this state"
        )

    return {
        "id": constituency.id,
        "name": constituency.name,
        "state_id": constituency.state_id
    }


# ==================================================
# ELECTIONS
# ==================================================

def calculate_status(
    election: models.Election
) -> str:

    now = datetime.now(timezone.utc)

    start = election.start_time

    end = election.end_time

    if start.tzinfo is None:
        start = start.replace(tzinfo=timezone.utc)

    if end.tzinfo is None:
        end = end.replace(tzinfo=timezone.utc)

    if now < start:
        return "UPCOMING"

    if now > end:
        return "CLOSED"

    return "ACTIVE"


@app.get("/elections")
def get_elections(
    state_id: int | None = None,
    status_filter: str | None = None,
    db: Session = Depends(get_db)
):

    elections = db.query(
        models.Election
    ).order_by(
        models.Election.start_time.desc()
    )

    if state_id:
        elections = elections.filter(
            models.Election.state_id == state_id
        )

    elections = elections.all()

    response = []

    for election in elections:

        current_status = calculate_status(election)

        response.append({
            "id": election.id,
            "title": election.title,
            "description": election.description,
            "state": election.state.name,
            "state_id": election.state_id,
            "constituency": election.constituency.name,
            "constituency_id": election.constituency_id,
            "start_time": election.start_time,
            "end_time": election.end_time,
            "status": current_status,
            "candidate_count": len(election.candidates)
        })

    if status_filter:
        response = [
            election
            for election in response
            if election["status"] == status_filter.upper()
        ]

    return response


@app.get("/elections/{election_id}")
def get_election(
    election_id: int,
    db: Session = Depends(get_db)
):

    election = db.query(
        models.Election
    ).filter(
        models.Election.id == election_id
    ).first()

    if not election:
        raise HTTPException(
            status_code=404,
            detail="Election not found"
        )

    current_status = calculate_status(election)

    return {
        "id": election.id,
        "title": election.title,
        "description": election.description,
        "state": election.state.name,
        "state_id": election.state_id,
        "constituency": election.constituency.name,
        "constituency_id": election.constituency_id,
        "start_time": election.start_time,
        "end_time": election.end_time,
        "status": current_status,
        "candidates": [
            {
                "id": candidate.id,
                "name": candidate.name,
                "party": candidate.party.name,
                "party_abbreviation": candidate.party.abbreviation,
                "party_id": candidate.party_id
            }
            for candidate in election.candidates
        ]
    }


@app.post("/admin/elections")
def create_election(
    request: ElectionRequest,
    db: Session = Depends(get_db),
    _: models.User = Depends(admin_required)
):

    if request.end_time <= request.start_time:
        raise HTTPException(
            status_code=400,
            detail="End time must be after start time"
        )

    state = db.query(models.State).filter(
        models.State.id == request.state_id
    ).first()

    if not state:
        raise HTTPException(
            status_code=404,
            detail="State not found"
        )

    constituency = db.query(
        models.Constituency
    ).filter(
        models.Constituency.id == request.constituency_id,
        models.Constituency.state_id == request.state_id
    ).first()

    if not constituency:
        raise HTTPException(
            status_code=404,
            detail="Constituency not found for selected state"
        )

    election = models.Election(
        title=request.title,
        description=request.description,
        state_id=request.state_id,
        constituency_id=request.constituency_id,
        start_time=request.start_time,
        end_time=request.end_time,
        status="UPCOMING"
    )

    db.add(election)
    db.commit()
    db.refresh(election)

    return {
        "message": "Election created successfully",
        "election_id": election.id
    }


@app.put("/admin/elections/{election_id}")
def update_election(
    election_id: int,
    request: ElectionUpdateRequest,
    db: Session = Depends(get_db),
    _: models.User = Depends(admin_required)
):

    election = db.query(
        models.Election
    ).filter(
        models.Election.id == election_id
    ).first()

    if not election:
        raise HTTPException(
            status_code=404,
            detail="Election not found"
        )

    if request.title is not None:
        election.title = request.title

    if request.description is not None:
        election.description = request.description

    if request.start_time is not None:
        election.start_time = request.start_time

    if request.end_time is not None:
        election.end_time = request.end_time

    if request.status is not None:

        allowed_statuses = [
            "UPCOMING",
            "ACTIVE",
            "CLOSED"
        ]

        if request.status.upper() not in allowed_statuses:
            raise HTTPException(
                status_code=400,
                detail="Invalid election status"
            )

        election.status = request.status.upper()

    db.commit()
    db.refresh(election)

    return {
        "message": "Election updated successfully"
    }


# ==================================================
# DELETE ELECTION
# ==================================================

@app.delete("/admin/elections/{election_id}")
def delete_election(
    election_id: int,
    db: Session = Depends(get_db),
    _: models.User = Depends(admin_required)
):

    election = db.query(
        models.Election
    ).filter(
        models.Election.id == election_id
    ).first()

    if not election:
        raise HTTPException(
            status_code=404,
            detail="Election not found"
        )

    # Delete votes belonging to this election
    db.query(models.Vote).filter(
        models.Vote.election_id == election_id
    ).delete(
        synchronize_session=False
    )

    # Delete candidates belonging to this election
    db.query(models.Candidate).filter(
        models.Candidate.election_id == election_id
    ).delete(
        synchronize_session=False
    )

    # Delete the election itself
    db.delete(election)

    db.commit()

    return {
        "message": "Election deleted successfully",
        "election_id" : election_id
    }

# ==================================================
# CANDIDATES
# ==================================================

@app.post("/admin/elections/{election_id}/candidates")
def create_candidate(
    election_id: int,
    request: CandidateRequest,
    db: Session = Depends(get_db),
    _: models.User = Depends(admin_required)
):

    election = db.query(
        models.Election
    ).filter(
        models.Election.id == election_id
    ).first()

    if not election:
        raise HTTPException(
            status_code=404,
            detail="Election not found"
        )

    party = db.query(
        models.Party
    ).filter(
        models.Party.id == request.party_id
    ).first()

    if not party:
        raise HTTPException(
            status_code=404,
            detail="Party not found"
        )

    candidate = models.Candidate(
        name=request.name.strip(),
        election_id=election_id,
        party_id=request.party_id
    )

    db.add(candidate)
    db.commit()
    db.refresh(candidate)

    return {
        "message": "Candidate added successfully",
        "candidate_id": candidate.id
    }



# ==================================================
# DELETE CANDIDATE
# ==================================================

@app.delete("/admin/candidates/{candidate_id}")
def delete_candidate(
    candidate_id: int,
    db: Session = Depends(get_db),
    _: models.User = Depends(admin_required)
):

    candidate = db.query(
        models.Candidate
    ).filter(
        models.Candidate.id == candidate_id
    ).first()

    if not candidate:
        raise HTTPException(
            status_code=404,
            detail="Candidate not found"
        )

    # Prevent deletion if votes already exist
    votes = db.query(
        models.Vote
    ).filter(
        models.Vote.candidate_id == candidate_id
    ).count()

    if votes > 0:
        raise HTTPException(
            status_code=409,
            detail="Candidate cannot be deleted because votes have already been recorded."
        )

    db.delete(candidate)
    db.commit()

    return {
        "message": "Candidate deleted successfully",
        "candidate_id": candidate_id
    }


# ==================================================
# DELETE PARTY
# ==================================================

@app.delete("/admin/parties/{party_id}")
def delete_party(
    party_id: int,
    db: Session = Depends(get_db),
    _: models.User = Depends(admin_required)
):

    party = db.query(
        models.Party
    ).filter(
        models.Party.id == party_id
    ).first()

    if not party:
        raise HTTPException(
            status_code=404,
            detail="Party not found"
        )

    # Party cannot be deleted while candidates are using it
    candidates = db.query(
        models.Candidate
    ).filter(
        models.Candidate.party_id == party_id
    ).count()

    if candidates > 0:
        raise HTTPException(
            status_code=409,
            detail="Party cannot be deleted while candidates are assigned to it. Delete those candidates first."
        )

    db.delete(party)
    db.commit()

    return {
        "message": "Party deleted successfully",
        "party_id": party_id
    }


# ==================================================
# CAST VOTE
# ==================================================

@app.post("/elections/{election_id}/vote")
def cast_vote(
    election_id: int,
    request: VoteRequest,
    db: Session = Depends(get_db),
    user: models.User = Depends(current_user)
):

    if user.role != "VOTER":
        raise HTTPException(
            status_code=403,
            detail="Only registered voters can cast votes"
        )
    election = db.query(
        models.Election
    ).filter(
        models.Election.id == election_id
    ).first()

    if not election:
        raise HTTPException(
            status_code=404,
            detail="Election not found"
        )

    if calculate_status(election) != "ACTIVE":
        raise HTTPException(
            status_code=400,
            detail="Voting is not currently active for this election"
        )

    candidate = db.query(
        models.Candidate
    ).filter(
        models.Candidate.id == request.candidate_id,
        models.Candidate.election_id == election_id
    ).first()

    if not candidate:
        raise HTTPException(
            status_code=404,
            detail="Candidate not found in this election"
        )

    existing_vote = db.query(
        models.Vote
    ).filter(
        models.Vote.election_id == election_id,
        models.Vote.voter_id == user.id
    ).first()

    if existing_vote:
        raise HTTPException(
            status_code=409,
            detail="You have already voted in this election"
        )

    vote = models.Vote(
        election_id=election_id,
        candidate_id=request.candidate_id,
        voter_id=user.id
    )

    db.add(vote)

    try:
        db.commit()

    except IntegrityError:
        db.rollback()

        raise HTTPException(
            status_code=409,
            detail="You have already voted in this election"
        )

    return {
        "message": "Vote recorded successfully",
        "election_id": election_id,
        "candidate": candidate.name
    }


# ==================================================
# RESULTS
# ==================================================

@app.get("/elections/{election_id}/results")
def election_results(
    election_id: int,
    db: Session = Depends(get_db)
):

    election = db.query(
        models.Election
    ).filter(
        models.Election.id == election_id
    ).first()

    if not election:
        raise HTTPException(
            status_code=404,
            detail="Election not found"
        )

    results = []

    total_votes = db.query(
        models.Vote
    ).filter(
        models.Vote.election_id == election_id
    ).count()

    for candidate in election.candidates:

        vote_count = db.query(
            models.Vote
        ).filter(
            models.Vote.election_id == election_id,
            models.Vote.candidate_id == candidate.id
        ).count()

        percentage = (
            round((vote_count / total_votes) * 100, 2)
            if total_votes
            else 0
        )

        results.append({
            "candidate_id": candidate.id,
            "candidate": candidate.name,
            "party": candidate.party.name,
            "party_abbreviation": candidate.party.abbreviation,
            "votes": vote_count,
            "percentage": percentage
        })

    results.sort(
        key=lambda item: item["votes"],
        reverse=True
    )

    return {
        "election": {
            "id": election.id,
            "title": election.title,
            "state": election.state.name,
            "constituency": election.constituency.name,
            "status": calculate_status(election)
        },
        "total_votes": total_votes,
        "results": results
    }


# ==================================================
# ADMIN DASHBOARD
# ==================================================

@app.get("/admin/dashboard")
def admin_dashboard(
    db: Session = Depends(get_db),
    _: models.User = Depends(admin_required)
):

    return {
        "users": db.query(models.User).count(),
        "states": db.query(models.State).count(),
        "parties": db.query(models.Party).count(),
        "constituencies": db.query(models.Constituency).count(),
        "elections": db.query(models.Election).count(),
        "candidates": db.query(models.Candidate).count(),
        "votes": db.query(models.Vote).count()
    }
