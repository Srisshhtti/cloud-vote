import { useEffect, useState } from "react";
import "./App.css";

const API_URL = "/api";

const emptyElection = {
  title: "",
  description: "",
  state_id: "",
  constituency_id: "",
  start_time: "",
  end_time: "",
};

function App() {
  // ============================================================
  // AUTH
  // ============================================================

  const [token, setToken] = useState(
    localStorage.getItem("cloud_vote_token")
  );

  const [user, setUser] = useState(null);

  const [authMode, setAuthMode] = useState("login");

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [adminUsers, setAdminUsers] = useState([]);
  const [adminUsersLoading, setAdminUsersLoading] = useState(false);

const [registerName, setRegisterName] = useState("");
const [registerUsername, setRegisterUsername] = useState("");
const [registerPassword, setRegisterPassword] = useState("");
const [registerConfirmPassword, setRegisterConfirmPassword] =
  useState("");

const [registeredVoterId, setRegisteredVoterId] = useState("");

  // ============================================================
  // GENERAL
  // ============================================================

  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("");

  const [loading, setLoading] = useState(false);

  // ============================================================
  // ELECTIONS
  // ============================================================

  const [elections, setElections] = useState([]);
  const [electionsLoading, setElectionsLoading] = useState(false);

  const [selectedElection, setSelectedElection] = useState(null);

  const [selectedCandidate, setSelectedCandidate] = useState(null);

  const [results, setResults] = useState(null);
  const [resultsLoading, setResultsLoading] = useState(false);

  // ============================================================
  // ADMIN
  // ============================================================

const getInitialAdminSection = () => {
  const path = window.location.pathname;

  if (path === "/admin/elections") return "manage";
  if (path === "/admin/candidates") return "candidate";
  if (path === "/admin/create-admin") return "administrator";
  if (path === "/admin/accounts") return "accounts";

  return "dashboard";
};

const [adminSection, setAdminSection] = useState(
  getInitialAdminSection
);
  const [adminStats, setAdminStats] = useState(null);
  const [adminStatsLoading, setAdminStatsLoading] = useState(false);

  const [states, setStates] = useState([]);
  const [constituencies, setConstituencies] = useState([]);
  const [parties, setParties] = useState([]);

  // Create election
  const [newElection, setNewElection] = useState(emptyElection);

  // Edit election
  const [editElection, setEditElection] = useState(null);

  // Candidate
  const [candidateElectionId, setCandidateElectionId] = useState("");
  const [candidateName, setCandidateName] = useState("");
  const [candidatePartyId, setCandidatePartyId] = useState("");

// Create Party
const [showCreateParty, setShowCreateParty] = useState(false);
const [newPartyName, setNewPartyName] = useState("");
const [newPartyAbbreviation, setNewPartyAbbreviation] = useState("");
const [creatingParty, setCreatingParty] = useState(false);


  // Administrator
  const [newAdminUsername, setNewAdminUsername] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [newAdminConfirmPassword, setNewAdminConfirmPassword] =
    useState("");

  // ============================================================
  // RESPONSE HELPER
  // ============================================================

  const parseResponse = async (response) => {
    const text = await response.text();

    if (!text) {
      return {};
    }

    try {
      return JSON.parse(text);
    } catch {
      return {
        detail: text,
      };
    }
  };

  // ============================================================
  // AUTH HEADERS
  // ============================================================

  const authHeaders = () => {
    const headers = {
      "Content-Type": "application/json",
    };

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    return headers;
  };

  // ============================================================
  // MESSAGE
  // ============================================================

  const showMessage = (text, type = "error") => {
    setMessage(text);
    setMessageType(type);

    window.setTimeout(() => {
      setMessage("");
      setMessageType("");
    }, 5000);
  };

  // ============================================================
  // LOGIN
  // ============================================================

  const login = async (event) => {
    event.preventDefault();

    if (!username.trim() || !password) {
      showMessage("Please enter your username and password.");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const formData = new URLSearchParams();

      formData.append("username", username.trim());
      formData.append("password", password);

      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: formData.toString(),
      });

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          data.detail || "Invalid username or password."
        );
      }

      localStorage.setItem(
        "cloud_vote_token",
        data.access_token
      );

      setToken(data.access_token);
      setUser(data.user);

      setUsername("");
      setPassword("");
      setMessage("");
    } catch (error) {
      console.error("Login error:", error);

      showMessage(
        error.message || "Unable to login."
      );
    } finally {
      setLoading(false);
    }
  };


// ============================================================
// REGISTER VOTER
// ============================================================

const registerVoter = async (event) => {
  event.preventDefault();

  if (!registerName.trim()) {
    showMessage("Please enter your full name.");
    return;
  }

  if (!registerUsername.trim()) {
    showMessage("Please enter a username.");
    return;
  }

  if (registerPassword.length < 6) {
    showMessage("Password must contain at least 6 characters.");
    return;
  }

  if (registerPassword !== registerConfirmPassword) {
    showMessage("Passwords do not match.");
    return;
  }

  setLoading(true);
  setMessage("");

  try {
    const response = await fetch(`${API_URL}/auth/register`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name: registerName.trim(),
        username: registerUsername.trim(),
        password: registerPassword,
      }),
    });

    const data = await parseResponse(response);

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to create voter account."
      );
    }


setRegisteredVoterId(data.voter_id || "");

setMessage(
  "Voter account created successfully. Please save your Voter ID before signing in."
);
setMessageType("success");

setRegisterName("");
setRegisterUsername("");
setRegisterPassword("");
setRegisterConfirmPassword("");


    setAuthMode("login");
  } catch (error) {
    console.error("Register error:", error);
    showMessage(
      error.message || "Unable to create voter account."
    );
  } finally {
    setLoading(false);
  }
};

  // ============================================================
  // CURRENT USER
  // ============================================================

  const fetchCurrentUser = async () => {
    try {
      const response = await fetch(
        `${API_URL}/auth/me`,
        {
          headers: authHeaders(),
        }
      );

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          data.detail || "Authentication expired."
        );
      }

      setUser(data);
    } catch (error) {
      console.error("Current user error:", error);

      localStorage.removeItem("cloud_vote_token");
      setToken(null);
      setUser(null);
    }
  };

  // ============================================================
  // LOGOUT
  // ============================================================

  const logout = () => {
    localStorage.removeItem("cloud_vote_token");

    setToken(null);
    setUser(null);

    setSelectedElection(null);
    setSelectedCandidate(null);
    setResults(null);

    setAdminSection("dashboard");

    showMessage("Logged out successfully.", "success");
  };

  // ============================================================
  // FETCH ELECTIONS
  // ============================================================

  const fetchElections = async () => {
    setElectionsLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/elections`
      );

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to load elections."
        );
      }

      setElections(
        Array.isArray(data) ? data : []
      );
    } catch (error) {
      console.error("Elections error:", error);

      showMessage(
        error.message ||
          "Unable to load elections."
      );

      setElections([]);
    } finally {
      setElectionsLoading(false);
    }
  };


// ============================================================
// ADMIN ACCOUNT MANAGEMENT
// ============================================================

const fetchAdminUsers = async () => {
  setAdminUsersLoading(true);

  try {
    const response = await fetch(
      `${API_URL}/admin/users`,
      {
        headers: authHeaders(),
      }
    );

    const data = await parseResponse(response);

    if (!response.ok) {
      throw new Error(
        data.detail ||
          "Unable to load administrator accounts."
      );
    }

    setAdminUsers(
      Array.isArray(data) ? data : []
    );
  } catch (error) {
    console.error(
      "Admin users error:",
      error
    );

    showMessage(
      error.message ||
        "Unable to load administrator accounts."
    );

    setAdminUsers([]);
  } finally {
    setAdminUsersLoading(false);
  }
};

const deleteAdminUser = async (
  userId,
  username
) => {
  const confirmed = window.confirm(
    `Delete administrator "${username}"?\n\nThis action cannot be undone.`
  );

  if (!confirmed) {
    return;
  }

  setLoading(true);

  try {
    const response = await fetch(
      `${API_URL}/admin/users/${userId}`,
      {
        method: "DELETE",
        headers: authHeaders(),
      }
    );

    const data = await parseResponse(response);

    if (!response.ok) {
      throw new Error(
        data.detail ||
          "Unable to delete administrator."
      );
    }

    showMessage(
      `Administrator "${username}" deleted successfully.`,
      "success"
    );

    await fetchAdminUsers();
  } catch (error) {
    console.error(
      "Delete administrator error:",
      error
    );

    showMessage(
      error.message ||
        "Unable to delete administrator."
    );
  } finally {
    setLoading(false);
  }
};


  // ============================================================
  // ELECTION DETAILS
  // ============================================================

  const openElection = async (electionId) => {
    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/elections/${electionId}`
      );

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          data.detail ||
            "Unable to load election details."
        );
      }

      setSelectedElection(data);
      setSelectedCandidate(null);

      await fetchResults(electionId);
    } catch (error) {
      console.error("Election details error:", error);

      showMessage(
        error.message ||
          "Unable to load election details."
      );
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // RESULTS
  // ============================================================

  const fetchResults = async (electionId) => {
    setResultsLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/elections/${electionId}/results`
      );

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          data.detail ||
            "Unable to load results."
        );
      }

      setResults(data);
    } catch (error) {
      console.error("Results error:", error);
      setResults(null);
    } finally {
      setResultsLoading(false);
    }
  };

  // ============================================================
  // VOTE
  // ============================================================

  const castVote = async () => {
    if (!selectedElection || !selectedCandidate) {
      showMessage(
        "Please select a candidate first."
      );
      return;
    }

    const confirmed = window.confirm(
      `Are you sure you want to vote for ${selectedCandidate.name}?`
    );

    if (!confirmed) {
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/elections/${selectedElection.id}/vote`,
        {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            candidate_id: selectedCandidate.id,
          }),
        }
      );

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          data.detail || "Unable to cast vote."
        );
      }

      showMessage(
        `Vote recorded successfully for ${
          data.candidate ||
          selectedCandidate.name
        }.`,
        "success"
      );

      setSelectedCandidate(null);

      await fetchResults(
        selectedElection.id
      );
    } catch (error) {
      console.error("Voting error:", error);

      showMessage(
        error.message ||
          "Unable to cast vote."
      );
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // ADMIN DASHBOARD
  // ============================================================

  const fetchAdminStats = async () => {
    setAdminStatsLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/admin/dashboard`,
        {
          headers: authHeaders(),
        }
      );

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          data.detail ||
            "Unable to load admin dashboard."
        );
      }

      setAdminStats(data);
    } catch (error) {
      console.error(
        "Admin dashboard error:",
        error
      );

      showMessage(
        error.message ||
          "Unable to load admin dashboard."
      );
    } finally {
      setAdminStatsLoading(false);
    }
  };

  // ============================================================
  // FETCH STATES
  // ============================================================

  const fetchStates = async () => {
    try {
      const response = await fetch(
        `${API_URL}/states`
      );

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          data.detail ||
            "Unable to load states."
        );
      }

      setStates(
        Array.isArray(data) ? data : []
      );
    } catch (error) {
      console.error("States error:", error);

      showMessage(
        error.message ||
          "Unable to load states."
      );
    }
  };

  // ============================================================
  // FETCH PARTIES
  // ============================================================

  const fetchParties = async () => {
    try {
      const response = await fetch(
        `${API_URL}/parties`
      );

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          data.detail ||
            "Unable to load parties."
        );
      }

      setParties(
        Array.isArray(data) ? data : []
      );
    } catch (error) {
      console.error("Parties error:", error);

      showMessage(
        error.message ||
          "Unable to load parties."
      );
    }
  };

// ==================================================
// CREATE PARTY
// ==================================================

const createParty = async (event) => {
  event.preventDefault();

  if (
    !newPartyName.trim() ||
    !newPartyAbbreviation.trim()
  ) {
    showMessage(
      "Please enter party name and abbreviation."
    );
    return;
  }

  setCreatingParty(true);

  try {
    const response = await fetch(
      `${API_URL}/admin/parties`,
      {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          name: newPartyName.trim(),
          abbreviation:
            newPartyAbbreviation.trim().toUpperCase(),
        }),
      }
    );

    const data = await parseResponse(response);

    if (!response.ok) {
      throw new Error(
        data.detail ||
          "Unable to create party."
      );
    }

    await fetchParties();

    setCandidatePartyId(
      String(data.id)
    );

    setNewPartyName("");
    setNewPartyAbbreviation("");
    setShowCreateParty(false);

    showMessage(
      `Party "${data.name}" created successfully.`,
      "success"
    );

  } catch (error) {
    console.error(
      "Create party error:",
      error
    );

    showMessage(
      error.message ||
        "Unable to create party."
    );

  } finally {
    setCreatingParty(false);
  }
};


// ============================================================
// DELETE PARTY
// ============================================================

const deleteParty = async (partyId, partyName) => {
  const confirmed = window.confirm(
    `Are you sure you want to delete "${partyName}"?`
  );

  if (!confirmed) return;

  setLoading(true);

  try {
    const response = await fetch(
      `${API_URL}/admin/parties/${partyId}`,
      {
        method: "DELETE",
        headers: authHeaders(),
      }
    );

    const data = await parseResponse(response);

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to delete party."
      );
    }

    await fetchParties();

    showMessage(
      `Party "${partyName}" deleted successfully.`,
      "success"
    );
  } catch (error) {
    console.error("Delete party error:", error);

    showMessage(
      error.message || "Unable to delete party."
    );
  } finally {
    setLoading(false);
  }
};


// ============================================================
// DELETE CANDIDATE
// ============================================================

const deleteCandidate = async (
  candidateId,
  candidateName
) => {
  const confirmed = window.confirm(
    `Are you sure you want to delete "${candidateName}"?`
  );

  if (!confirmed) return;

  setLoading(true);

  try {
    const response = await fetch(
      `${API_URL}/admin/candidates/${candidateId}`,
      {
        method: "DELETE",
        headers: authHeaders(),
      }
    );

    const data = await parseResponse(response);

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to delete candidate."
      );
    }

    showMessage(
      `Candidate "${candidateName}" deleted successfully.`,
      "success"
    );

    // Refresh elections so candidate lists/counts update
    await fetchElections();

  } catch (error) {
    console.error(
      "Delete candidate error:",
      error
    );

    showMessage(
      error.message ||
        "Unable to delete candidate."
    );
  } finally {
    setLoading(false);
  }
};


  // ============================================================
  // FETCH CONSTITUENCIES
  // ============================================================

  const fetchConstituencies = async (stateId) => {
    if (!stateId) {
      setConstituencies([]);
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/states/${stateId}/constituencies`
      );

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          data.detail ||
            "Unable to load constituencies."
        );
      }

      setConstituencies(
        Array.isArray(data) ? data : []
      );
    } catch (error) {
      console.error(
        "Constituencies error:",
        error
      );

      setConstituencies([]);

      showMessage(
        error.message ||
          "Unable to load constituencies."
      );
    }
  };

  // ============================================================
  // CREATE ELECTION
  // ============================================================

  const createElection = async (event) => {
    event.preventDefault();

    if (
      !newElection.title.trim() ||
      !newElection.state_id ||
      !newElection.constituency_id ||
      !newElection.start_time ||
      !newElection.end_time
    ) {
      showMessage(
        "Please fill in all required election fields."
      );
      return;
    }

    if (
      new Date(newElection.end_time) <=
      new Date(newElection.start_time)
    ) {
      showMessage(
        "End time must be after start time."
      );
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/admin/elections`,
        {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            title: newElection.title.trim(),
            description:
              newElection.description.trim() ||
              null,
            state_id:
              Number(newElection.state_id),
            constituency_id:
              Number(newElection.constituency_id),
            start_time:
              new Date(
                newElection.start_time
              ).toISOString(),
            end_time:
              new Date(
                newElection.end_time
              ).toISOString(),
          }),
        }
      );

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          data.detail ||
            "Unable to create election."
        );
      }

      showMessage(
        "Election created successfully.",
        "success"
      );

      setNewElection({
        ...emptyElection,
      });

      setConstituencies([]);

      await fetchElections();
      await fetchAdminStats();

      setAdminSection("manage");
    } catch (error) {
      console.error(
        "Create election error:",
        error
      );

      showMessage(
        error.message ||
          "Unable to create election."
      );
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // UPDATE ELECTION
  // ============================================================

  const updateElection = async (event) => {
    event.preventDefault();

    if (!editElection) {
      return;
    }

    if (!editElection.title.trim()) {
      showMessage(
        "Election title cannot be empty."
      );
      return;
    }

    if (
      new Date(editElection.end_time) <=
      new Date(editElection.start_time)
    ) {
      showMessage(
        "End time must be after start time."
      );
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/admin/elections/${editElection.id}`,
        {
          method: "PUT",
          headers: authHeaders(),
          body: JSON.stringify({
            title:
              editElection.title.trim(),

            description:
              editElection.description || null,

            start_time:
              new Date(
                editElection.start_time
              ).toISOString(),

            end_time:
              new Date(
                editElection.end_time
              ).toISOString(),

            status:
              editElection.status,
          }),
        }
      );

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          data.detail ||
            "Unable to update election."
        );
      }

      showMessage(
        "Election updated successfully.",
        "success"
      );

      setEditElection(null);

      await fetchElections();
      await fetchAdminStats();
    } catch (error) {
      console.error(
        "Update election error:",
        error
      );

      showMessage(
        error.message ||
          "Unable to update election."
      );
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // DELETE ELECTION
  // ============================================================

  const deleteElection = async (electionId) => {
    const election = elections.find(
      (item) => item.id === electionId
    );

    const confirmed = window.confirm(
      `Delete "${election?.title || "this election"}"?\n\nThis action cannot be undone.`
    );

    if (!confirmed) {
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/admin/elections/${electionId}`,
        {
          method: "DELETE",
          headers: authHeaders(),
        }
      );

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          data.detail ||
            "Unable to delete election."
        );
      }

      showMessage(
        "Election deleted successfully.",
        "success"
      );

      if (
        selectedElection &&
        selectedElection.id === electionId
      ) {
        setSelectedElection(null);
        setSelectedCandidate(null);
        setResults(null);
      }

      setEditElection(null);

      await fetchElections();
      await fetchAdminStats();
    } catch (error) {
      console.error(
        "Delete election error:",
        error
      );

      showMessage(
        error.message ||
          "Unable to delete election."
      );
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // ADD CANDIDATE
  // ============================================================

  const addCandidate = async (event) => {
    event.preventDefault();

    if (
      !candidateElectionId ||
      !candidateName.trim() ||
      !candidatePartyId
    ) {
      showMessage(
        "Please select an election, enter candidate name and select a party."
      );
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/admin/elections/${candidateElectionId}/candidates`,
        {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            name: candidateName.trim(),
            party_id:
              Number(candidatePartyId),
          }),
        }
      );

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          data.detail ||
            "Unable to add candidate."
        );
      }

      showMessage(
        "Candidate added successfully.",
        "success"
      );

      setCandidateName("");
      setCandidatePartyId("");

      await fetchElections();
      await fetchAdminStats();
    } catch (error) {
      console.error(
        "Add candidate error:",
        error
      );

      showMessage(
        error.message ||
          "Unable to add candidate."
      );
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // CREATE ADMINISTRATOR
  // ============================================================

  const createAdministrator = async (event) => {
    event.preventDefault();

    if (!newAdminUsername.trim()) {
      showMessage(
        "Please enter an administrator username."
      );
      return;
    }

    if (newAdminPassword.length < 6) {
      showMessage(
        "Password must contain at least 6 characters."
      );
      return;
    }

    if (
      newAdminPassword !==
      newAdminConfirmPassword
    ) {
      showMessage(
        "Administrator passwords do not match."
      );
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API_URL}/auth/admin/create`,
        {
          method: "POST",
          headers: authHeaders(),
          body: JSON.stringify({
            username:
              newAdminUsername.trim(),
            password:
              newAdminPassword,
          }),
        }
      );

      const data = await parseResponse(response);

      if (!response.ok) {
        throw new Error(
          data.detail ||
            "Unable to create administrator."
        );
      }

      showMessage(
        `Administrator "${newAdminUsername.trim()}" created successfully.`,
        "success"
      );

      setNewAdminUsername("");
      setNewAdminPassword("");
      setNewAdminConfirmPassword("");
    } catch (error) {
      console.error(
        "Create administrator error:",
        error
      );

      showMessage(
        error.message ||
          "Unable to create administrator."
      );
    } finally {
      setLoading(false);
    }
  };

  // ============================================================
  // FORMAT DATE
  // ============================================================

  const formatDate = (value) => {
    if (!value) {
      return "—";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return value;
    }

    return date.toLocaleString();
  };

  // ============================================================
  // STATUS CLASS
  // ============================================================

  const statusClass = (status) => {
    const normalized =
      String(status || "")
        .toLowerCase();

    return `status-badge status-${normalized}`;
  };

  // ============================================================
  // EDIT HELPERS
  // ============================================================

  const startEditingElection = (election) => {
    setEditElection({
      id: election.id,
      title: election.title || "",
      description:
        election.description || "",
      start_time: toDateTimeLocal(
        election.start_time
      ),
      end_time: toDateTimeLocal(
        election.end_time
      ),
      status:
        election.status || "UPCOMING",
    });

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const toDateTimeLocal = (value) => {
    if (!value) {
      return "";
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "";
    }

    const pad = (number) =>
      String(number).padStart(2, "0");

    return `${date.getFullYear()}-${pad(
      date.getMonth() + 1
    )}-${pad(
      date.getDate()
    )}T${pad(
      date.getHours()
    )}:${pad(
      date.getMinutes()
    )}`;
  };

  // ============================================================
  // EFFECTS
  // ============================================================

  useEffect(() => {
    if (token) {
      fetchCurrentUser();
    }
  }, [token]);

  useEffect(() => {
    if (!user) {
      return;
    }

    fetchElections();

    if (user.role === "ADMIN") {
      fetchAdminStats();
      fetchStates();
      fetchParties();
    }
  }, [user]);

  useEffect(() => {
    if (newElection.state_id) {
      fetchConstituencies(
        newElection.state_id
      );
    } else {
      setConstituencies([]);
    }
  }, [newElection.state_id]);



// ============================================================
// LOGIN / REGISTER PAGE
// ============================================================

if (!token || !user) {
  return (
    <div className="app login-page">
      <div className="login-card">
        <div className="brand-icon">
          ✓
        </div>

        <h1>Cloud Vote</h1>

        <p className="brand-subtitle">
          Cloud-Native Election Platform
        </p>

        <div className="login-divider" />

        {authMode === "login" ? (
          <>
            <h2>Welcome Back</h2>

            <p className="login-description">
              Sign in to access the election platform.
            </p>

            {message && (
              <div className={`message ${messageType}`}>
                {message}
              </div>
            )}

{registeredVoterId && (
  <div className="voter-id-card">
    <div className="voter-id-content">
      <span className="voter-id-label">
        Your Voter ID
      </span>

      <strong>{registeredVoterId}</strong>

      <p>
        Please save this Voter ID. You will need it
        along with your password to sign in.
      </p>
    </div>

    <button
      type="button"
      className="secondary-button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(
            registeredVoterId
          );

          setMessage("Voter ID copied successfully.");
          setMessageType("success");
        } catch (error) {
          console.error("Copy Voter ID error:", error);
          showMessage("Unable to copy Voter ID.");
        }
      }}
    >
      Copy Voter ID
    </button>
  </div>
)}

            <form onSubmit={login}>
              <div className="form-group">
                <label>Username / Voter ID</label>

                <input
                  type="text"
                  placeholder="Enter your username or Voter ID"
                  value={username}
                  onChange={(event) =>
                    setUsername(event.target.value)
                  }
                />
              </div>

              <div className="form-group">
                <label>Password</label>

                <input
                  type="password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(event) =>
                    setPassword(event.target.value)
                  }
                />
              </div>

              <button
                className="primary-button full-width"
                type="submit"
                disabled={loading}
              >
                {loading ? "Signing in..." : "Sign In"}
              </button>
            </form>

            <div className="auth-switch">
              <span>Don't have a voter account?</span>

              <button
                className="link-button"
                onClick={() => {
                  setAuthMode("register");
                  setMessage("");
                }}
              >
                Create Voter Account
              </button>
            </div>
          </>
        ) : (
          <>
            <h2>Create Voter Account</h2>

            <p className="login-description">
              Register as a voter to participate in elections.
            </p>

            {message && (
              <div className={`message ${messageType}`}>
                {message}
              </div>
            )}


           <form onSubmit={registerVoter}>

  {/* Full Name */}
  <div className="form-group">
    <label>Full Name</label>

    <input
      type="text"
      placeholder="Enter your full name"
      value={registerName}
      onChange={(event) =>
        setRegisterName(event.target.value)
      }
    />
  </div>

  {/* Username */}
  <div className="form-group">
    <label>Username</label>

    <input
      type="text"
      placeholder="Choose a username"
      value={registerUsername}
      onChange={(event) =>
        setRegisterUsername(event.target.value)
      }
    />
  </div>

  {/* Password */}
  <div className="form-group">
    <label>Password</label>

    <input
      type="password"
      placeholder="Minimum 6 characters"
      value={registerPassword}
      onChange={(event) =>
        setRegisterPassword(event.target.value)
      }
    />
  </div>

  {/* Confirm Password */}
  <div className="form-group">
    <label>Confirm Password</label>

    <input
      type="password"
      placeholder="Repeat password"
      value={registerConfirmPassword}
      onChange={(event) =>
        setRegisterConfirmPassword(event.target.value)
      }
    />
  </div>

  <button
    className="primary-button full-width"
    type="submit"
    disabled={loading}
  >
    {loading ? "Creating..." : "Create Voter Account"}
  </button>

</form>


            <div className="auth-switch">
              <span>Already have an account?</span>

              <button
                className="link-button"
                onClick={() => {
                  setAuthMode("login");
                  setMessage("");
                }}
              >
                Sign In
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

  // ============================================================
  // ADMIN DASHBOARD
  // ============================================================

  if (
    user.role === "ADMIN" &&
    !selectedElection
  ) {
    return (
      <div className="app">
        <header className="header">
          <div className="header-top">
            <div className="brand-small">
              <span>✓</span>
              Cloud Vote
            </div>

            <div className="user-area">
              <span>{user.username}</span>

              <span className="role-badge">
                ADMIN
              </span>

              <button
                className="logout-button"
                onClick={logout}
              >
                Logout
              </button>
            </div>
          </div>

          <div className="header-content">
            <h1>
              Administrator Dashboard
            </h1>

            <p>
              Manage elections, candidates
              and administrators.
            </p>
          </div>
        </header>

        <main className="container">
          {message && (
            <div
              className={`message ${messageType}`}
            >
              <span>
                {messageType ===
                "success"
                  ? "✓"
                  : "!"}
              </span>

              {message}
            </div>
          )}

          <nav className="admin-nav">
            <button
              className={
                adminSection ===
                "dashboard"
                  ? "admin-nav-active"
                  : ""
              }



             onClick={() => {
               setAdminSection("dashboard"); 
               window.history.pushState({}, "", "/admin/dashboard");
             }}

            >
              Dashboard
            </button>

            <button
              className={
                adminSection ===
                "create"
                  ? "admin-nav-active"
                  : ""
              }


onClick={() => {
  setAdminSection("create");
  window.history.pushState({}, "", "/admin/create-election");
}}

            >
              Create Election
            </button>

            <button
              className={
                adminSection ===
                "manage"
                  ? "admin-nav-active"
                  : ""
              }

              onClick={() => {
                 setAdminSection("manage");
                 window.history.pushState({}, "", "/admin/elections");
            }}

            >
              Manage Elections
            </button>

            <button
              className={
                adminSection ===
                "candidate"
                  ? "admin-nav-active"
                  : ""
              }

              onClick={() => {
                  setAdminSection("candidate");
                  window.history.pushState({}, "", "/admin/candidates");
            }}

            >
              Add Candidate
            </button>

            <button
              className={
                adminSection ===
                "administrator"
                  ? "admin-nav-active"
                  : ""
              }


onClick={() => {
  setAdminSection("administrator");
  window.history.pushState({}, "", "/admin/create-admin");
}}

            >
              Create Administrator
            </button>
            
            <button
              className={
                adminSection ===
                "accounts"
                  ? "admin-nav-active"
                  : ""
              }


onClick={() => {
  setAdminSection("accounts");
  window.history.pushState({}, "", "/admin/accounts");
  fetchAdminUsers();
}}

            >
              Manage Accounts
            </button>

          </nav>

          {/* =====================================================
              ADMIN DASHBOARD
          ====================================================== */}

          {adminSection ===
            "dashboard" && (
            <section className="admin-section">
              <div className="section-heading">
                <div>
                  <h2>
                    Platform Overview
                  </h2>

                  <p>
                    Current Cloud Vote
                    platform statistics.
                  </p>
                </div>

                <button
                  className="secondary-button"
                  onClick={
                    fetchAdminStats
                  }
                  disabled={
                    adminStatsLoading
                  }
                >
                  {adminStatsLoading
                    ? "Loading..."
                    : "↻ Refresh"}
                </button>
              </div>

              {adminStats ? (
                <div className="stats-grid">
                  <div className="stat-card">
                    <span>
                      Users
                    </span>

                    <strong>
                      {
                        adminStats.users
                      }
                    </strong>
                  </div>

                  <div className="stat-card">
                    <span>
                      Elections
                    </span>

                    <strong>
                      {
                        adminStats.elections
                      }
                    </strong>
                  </div>

                  <div className="stat-card">
                    <span>
                      Candidates
                    </span>

                    <strong>
                      {
                        adminStats.candidates
                      }
                    </strong>
                  </div>

                  <div className="stat-card">
                    <span>
                      Votes
                    </span>

                    <strong>
                      {
                        adminStats.votes
                      }
                    </strong>
                  </div>

                  <div className="stat-card">
                    <span>
                      States
                    </span>

                    <strong>
                      {
                        adminStats.states
                      }
                    </strong>
                  </div>

                  <div className="stat-card">
                    <span>
                      Parties
                    </span>

                    <strong>
                      {
                        adminStats.parties
                      }
                    </strong>
                  </div>
                </div>
              ) : (
                <div className="empty-state">
                  Unable to load dashboard
                  statistics.
                </div>
              )}

              <div className="section-heading election-heading">
                <div>
                  <h2>
                    Recent Elections
                  </h2>

                  <p>
                    Quickly manage existing
                    elections.
                  </p>
                </div>

                <button
                  className="secondary-button"
                  onClick={() =>
                    setAdminSection(
                      "manage"
                    )
                  }
                >
                  View All Elections
                </button>
              </div>

              <ElectionList
                elections={elections}
                loading={
                  electionsLoading
                }
                onOpen={openElection}
                onEdit={
                  startEditingElection
                }
                onDelete={
                  deleteElection
                }
                admin
              />
            </section>
          )}


          {/* =====================================================
              MANAGE ADMINISTRATOR ACCOUNTS
          ====================================================== */}

          {adminSection ===
            "accounts" && (
            <section className="admin-section">
              <div className="section-heading">
                <div>
                  <h2>
                    Manage Administrator Accounts
                  </h2>

                  <p>
                    View and manage administrator
                    accounts on the Cloud Vote platform.
                  </p>
                </div>

                <button
                  className="secondary-button"
                  onClick={fetchAdminUsers}
                  disabled={adminUsersLoading}
                >
                  {adminUsersLoading
                    ? "Loading..."
                    : "↻ Refresh"}
                </button>
              </div>

              {adminUsersLoading ? (
                <p>Loading administrator accounts...</p>
              ) : adminUsers.length === 0 ? (
                <p>
                  No administrator accounts found.
                </p>
              ) : (
                <div className="account-list">
                  {adminUsers.map((admin) => (
                    <div
                      className="account-card"
                      key={admin.id}
                    >
                      <div className="account-info">
                        <div className="account-avatar">
                          {admin.username
                            .charAt(0)
                            .toUpperCase()}
                        </div>

                        <div>
                          <strong>
                            {admin.username}
                          </strong>

                          <span>
                            {admin.is_primary_admin
                              ? "👑 Primary Administrator"
                              : "Administrator"}
                          </span>

                          <small>
                            Created:{" "}
                            {admin.created_at
                              ? new Date(
                                  admin.created_at
                                ).toLocaleDateString()
                              : "N/A"}
                          </small>
                        </div>
                      </div>

                      {!admin.is_primary_admin && (
                        <button
                          className="danger-button"
                          onClick={() =>
                            deleteAdminUser(
                              admin.id,
                              admin.username
                            )
                          }
                          disabled={loading}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}



          {/* =====================================================
              CREATE ELECTION
          ====================================================== */}

          {adminSection ===
            "create" && (
            <section className="admin-section">
              <div className="section-heading">
                <div>
                  <h2>
                    Create Election
                  </h2>

                  <p>
                    Create a new state-wise
                    election.
                  </p>
                </div>
              </div>

              <form
                className="form-card"
                onSubmit={
                  createElection
                }
              >
                <div className="form-group">
                  <label>
                    Election Title *
                  </label>

                  <input
                    type="text"
                    placeholder="e.g. Delhi Assembly Election 2026"
                    value={
                      newElection.title
                    }
                    onChange={(event) =>
                      setNewElection({
                        ...newElection,
                        title:
                          event.target
                            .value,
                      })
                    }
                  />
                </div>

                <div className="form-group">
                  <label>
                    Description
                  </label>

                  <textarea
                    placeholder="Describe the election..."
                    value={
                      newElection.description
                    }
                    onChange={(event) =>
                      setNewElection({
                        ...newElection,
                        description:
                          event.target
                            .value,
                      })
                    }
                  />
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>
                      State *
                    </label>

                    <select
                      value={
                        newElection.state_id
                      }
                      onChange={(event) =>
                        setNewElection({
                          ...newElection,
                          state_id:
                            event.target
                              .value,
                          constituency_id:
                            "",
                        })
                      }
                    >
                      <option value="">
                        Select State
                      </option>

                      {states.map(
                        (state) => (
                          <option
                            key={
                              state.id
                            }
                            value={
                              state.id
                            }
                          >
                            {state.name}
                          </option>
                        )
                      )}
                    </select>

                    {states.length ===
                      0 && (
                      <small>
                        No states are
                        available in the
                        database.
                      </small>
                    )}
                  </div>

                  <div className="form-group">
                    <label>
                      Constituency *
                    </label>

                    <select
                      value={
                        newElection.constituency_id
                      }
                      onChange={(event) =>
                        setNewElection({
                          ...newElection,
                          constituency_id:
                            event.target
                              .value,
                        })
                      }
                      disabled={
                        !newElection.state_id
                      }
                    >
                      <option value="">
                        Select Constituency
                      </option>

                      {constituencies.map(
                        (
                          constituency
                        ) => (
                          <option
                            key={
                              constituency.id
                            }
                            value={
                              constituency.id
                            }
                          >
                            {
                              constituency.name
                            }
                          </option>
                        )
                      )}
                    </select>

                    {newElection.state_id &&
                      constituencies.length ===
                        0 && (
                        <small>
                          No constituencies
                          found for this
                          state.
                        </small>
                      )}
                  </div>
                </div>

                <div className="form-row">
                  <div className="form-group">
                    <label>
                      Start Date & Time *
                    </label>

                    <input
                      type="datetime-local"
                      value={
                        newElection.start_time
                      }
                      onChange={(event) =>
                        setNewElection({
                          ...newElection,
                          start_time:
                            event.target
                              .value,
                        })
                      }
                    />
                  </div>

                  <div className="form-group">
                    <label>
                      End Date & Time *
                    </label>

                    <input
                      type="datetime-local"
                      value={
                        newElection.end_time
                      }
                      onChange={(event) =>
                        setNewElection({
                          ...newElection,
                          end_time:
                            event.target
                              .value,
                        })
                      }
                    />
                  </div>
                </div>

                <button
                  className="primary-button"
                  type="submit"
                  disabled={loading}
                >
                  {loading
                    ? "Creating..."
                    : "Create Election"}
                </button>
              </form>
            </section>
          )}

          {/* =====================================================
              MANAGE ELECTIONS
          ====================================================== */}

          {adminSection ===
            "manage" && (
            <section className="admin-section">
              <div className="section-heading">
                <div>
                  <h2>
                    Manage Elections
                  </h2>

                  <p>
                    Edit status, update
                    details or delete
                    elections.
                  </p>
                </div>

                <button
                  className="secondary-button"
                  onClick={
                    fetchElections
                  }
                >
                  ↻ Refresh
                </button>
              </div>

              {editElection && (
                <div className="edit-card">
                  <div className="section-heading">
                    <div>
                      <h3>
                        Edit Election
                      </h3>

                      <p>
                        Update election
                        information and
                        status.
                      </p>
                    </div>

                    <button
                      className="text-button"
                      onClick={() =>
                        setEditElection(
                          null
                        )
                      }
                    >
                      Cancel
                    </button>
                  </div>

                  <form
                    onSubmit={
                      updateElection
                    }
                  >
                    <div className="form-group">
                      <label>
                        Election Title
                      </label>

                      <input
                        type="text"
                        value={
                          editElection.title
                        }
                        onChange={(
                          event
                        ) =>
                          setEditElection({
                            ...editElection,
                            title:
                              event.target
                                .value,
                          })
                        }
                      />
                    </div>

                    <div className="form-group">
                      <label>
                        Description
                      </label>

                      <textarea
                        value={
                          editElection.description
                        }
                        onChange={(
                          event
                        ) =>
                          setEditElection({
                            ...editElection,
                            description:
                              event.target
                                .value,
                          })
                        }
                      />
                    </div>

                    <div className="form-row">
                      <div className="form-group">
                        <label>
                          Start Date & Time
                        </label>

                        <input
                          type="datetime-local"
                          value={
                            editElection.start_time
                          }
                          onChange={(
                            event
                          ) =>
                            setEditElection({
                              ...editElection,
                              start_time:
                                event.target
                                  .value,
                            })
                          }
                        />
                      </div>

                      <div className="form-group">
                        <label>
                          End Date & Time
                        </label>

                        <input
                          type="datetime-local"
                          value={
                            editElection.end_time
                          }
                          onChange={(
                            event
                          ) =>
                            setEditElection({
                              ...editElection,
                              end_time:
                                event.target
                                  .value,
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label>
                        Election Status
                      </label>

                      <select
                        value={
                          editElection.status
                        }
                        onChange={(
                          event
                        ) =>
                          setEditElection({
                            ...editElection,
                            status:
                              event.target
                                .value,
                          })
                        }
                      >
                        <option value="UPCOMING">
                          UPCOMING
                        </option>

                        <option value="ACTIVE">
                          ACTIVE
                        </option>

                        <option value="CLOSED">
                          CLOSED
                        </option>
                      </select>
                    </div>

                    <button
                      className="primary-button"
                      type="submit"
                      disabled={loading}
                    >
                      {loading
                        ? "Updating..."
                        : "Save Changes"}
                    </button>
                  </form>
                </div>
              )}

              <ElectionList
                elections={elections}
                loading={
                  electionsLoading
                }
                onOpen={openElection}
                onEdit={
                  startEditingElection
                }
                onDelete={
                  deleteElection
                }
                admin
              />
            </section>
          )}


{/* =========================
    ADD CANDIDATE
========================= */}

{adminSection === "candidate" && (
  <section className="card">

    <div className="card-heading">
      <h2>
        Add Candidate
      </h2>

      <p>
        Add a candidate to an existing election.
      </p>
    </div>

    <form
      className="admin-form"
      onSubmit={addCandidate}
    >

      {/* =========================
          ELECTION
      ========================= */}

      <div className="form-group">

        <label>
          Election *
        </label>

        <select
          value={candidateElectionId}
          onChange={(event) =>
            setCandidateElectionId(
              event.target.value
            )
          }
        >

          <option value="">
            Select Election
          </option>

          {elections.map((election) => (
            <option
              key={election.id}
              value={election.id}
            >
              {election.title}
            </option>
          ))}

        </select>

      </div>


      {/* =========================
          CANDIDATE NAME
      ========================= */}

      <div className="form-group">

        <label>
          Candidate Name *
        </label>

        <input
          type="text"
          placeholder="Enter candidate name"
          value={candidateName}
          onChange={(event) =>
            setCandidateName(
              event.target.value
            )
          }
        />

      </div>


      {/* =========================
          POLITICAL PARTY
      ========================= */}

      <div className="form-group">

        <label>
          Political Party *
        </label>

        <select
          value={candidatePartyId}
          onChange={(event) =>
            setCandidatePartyId(
              event.target.value
            )
          }
        >

          <option value="">
            Select Party
          </option>

          {parties.map((party) => (
            <option
              key={party.id}
              value={party.id}
            >
              {party.name} ({party.abbreviation})
            </option>
          ))}

        </select>

      </div>


      {/* =========================
          CREATE NEW PARTY BUTTON
      ========================= */}

      <button
        type="button"
        className="secondary-button"
        onClick={() =>
          setShowCreateParty(
            !showCreateParty
          )
        }
        style={{
          width: "100%",
          marginBottom: "20px"
        }}
      >
        {showCreateParty
          ? "− Cancel Create Party"
          : "+ Create New Political Party"}
      </button>


      {/* =========================
          CREATE NEW PARTY FORM
      ========================= */}

      {showCreateParty && (
        <div
          className="form-group"
          style={{
            padding: "24px",
            marginBottom: "24px",
            border: "1px solid #dbe3f0",
            borderRadius: "14px",
            background: "#f8fafc"
          }}
        >

          <h3
            style={{
              marginTop: 0,
              marginBottom: "8px"
            }}
          >
            Create New Political Party
          </h3>

          <p
            style={{
              marginTop: 0,
              marginBottom: "20px",
              color: "#64748b"
            }}
          >
            Add a new political party to the
            Cloud Vote platform.
          </p>


          {/* PARTY NAME */}

          <div className="form-group">

            <label>
              Party Name *
            </label>

            <input
              type="text"
              placeholder="Enter party name"
              value={newPartyName}
              onChange={(event) =>
                setNewPartyName(
                  event.target.value
                )
              }
            />

          </div>


          {/* PARTY ABBREVIATION */}

          <div className="form-group">

            <label>
              Party Abbreviation *
            </label>

            <input
              type="text"
              placeholder="e.g. BJP"
              value={newPartyAbbreviation}
              maxLength={10}
              onChange={(event) =>
                setNewPartyAbbreviation(
                  event.target.value
                )
              }
            />

          </div>


          {/* CREATE PARTY */}

          <button
            type="button"
            className="primary-button"
            disabled={creatingParty}
            onClick={createParty}
          >
            {creatingParty
              ? "Creating Party..."
              : "Create Party"}
          </button>

        </div>
      )}


      {/* =========================
          ADD CANDIDATE
      ========================= */}

      <button
        className="primary-button"
        type="submit"
        disabled={loading}
      >
        {loading
          ? "Adding..."
          : "Add Candidate"}
      </button>

    </form>

  </section>
)}

          {/* =====================================================
              CREATE ADMINISTRATOR
          ====================================================== */}

          {adminSection ===
            "administrator" && (
            <section className="admin-section">
              <div className="section-heading">
                <div>
                  <h2>
                    Create Administrator
                  </h2>

                  <p>
                    Only an existing
                    administrator can
                    create another
                    administrator.
                  </p>
                </div>
              </div>

              <div className="warning-box">
                <strong>
                  Administrator Access
                </strong>

                <p>
                  The new account will
                  have ADMIN privileges
                  and will be able to
                  manage elections,
                  candidates and other
                  administrators.
                </p>
              </div>

              <form
                className="form-card"
                onSubmit={
                  createAdministrator
                }
              >
                <div className="form-group">
                  <label>
                    Administrator Username *
                  </label>

                  <input
                    type="text"
                    placeholder="Enter administrator username"
                    value={
                      newAdminUsername
                    }
                    onChange={(event) =>
                      setNewAdminUsername(
                        event.target
                          .value
                      )
                    }
                  />
                </div>

                <div className="form-group">
                  <label>
                    Password *
                  </label>

                  <input
                    type="password"
                    placeholder="Minimum 6 characters"
                    value={
                      newAdminPassword
                    }
                    onChange={(event) =>
                      setNewAdminPassword(
                        event.target
                          .value
                      )
                    }
                  />
                </div>

                <div className="form-group">
                  <label>
                    Confirm Password *
                  </label>

                  <input
                    type="password"
                    placeholder="Repeat administrator password"
                    value={
                      newAdminConfirmPassword
                    }
                    onChange={(event) =>
                      setNewAdminConfirmPassword(
                        event.target
                          .value
                      )
                    }
                  />
                </div>

                <button
                  className="primary-button"
                  type="submit"
                  disabled={loading}
                >
                  {loading
                    ? "Creating..."
                    : "Create Administrator"}
                </button>
              </form>
            </section>
          )}
        </main>
      </div>
    );
  }


  // ============================================================
  // VOTER ELECTION DETAIL
  // ============================================================

  if (selectedElection){
    return (
      <div className="app">
        <header className="header">
          <div className="header-top">
            <div className="brand-small">
              <span>✓</span>
              Cloud Vote
            </div>

            <div className="user-area">
              <span>
                {user.username}
              </span>

              <span className="role-badge">
                {user.role}
              </span>

              <button
                className="logout-button"
                onClick={logout}
              >
                Logout
              </button>
            </div>
          </div>
        </header>

        <main className="container">
          {message && (
            <div
              className={`message ${messageType}`}
            >
              {message}
            </div>
          )}

          <button
            className="back-button"
            onClick={() => {
              setSelectedElection(
                null
              );
              setSelectedCandidate(
                null
              );
              setResults(null);
            }}
          >
            ← Back to Dashboard
          </button>

          <section className="detail-card">
            <div className="detail-header">
              <div>
                <span
                  className={statusClass(
                    selectedElection.status
                  )}
                >
                  {
                    selectedElection.status
                  }
                </span>

                <h1>
                  {
                    selectedElection.title
                  }
                </h1>

                <p>
                  {
                    selectedElection.description ||
                    "No description available."
                  }
                </p>
              </div>
            </div>

            <div className="election-meta">
              <div>
                <span>
                  State
                </span>

                <strong>
                  {
                    selectedElection.state
                  }
                </strong>
              </div>

              <div>
                <span>
                  Constituency
                </span>

                <strong>
                  {
                    selectedElection.constituency
                  }
                </strong>
              </div>

              <div>
                <span>
                  Starts
                </span>

                <strong>
                  {formatDate(
                    selectedElection.start_time
                  )}
                </strong>
              </div>

              <div>
                <span>
                  Ends
                </span>

                <strong>
                  {formatDate(
                    selectedElection.end_time
                  )}
                </strong>
              </div>
            </div>

            <h2>
              Candidates
            </h2>

            {selectedElection.candidates
              ?.length ? (
              <div className="candidate-grid">
                {selectedElection.candidates.map(
                  (candidate) => (
                    <button
                      key={
                        candidate.id
                      }
                      className={
                        selectedCandidate?.id ===
                        candidate.id
                          ? "candidate-card candidate-selected"
                          : "candidate-card"
                      }
                      onClick={() =>
                        setSelectedCandidate(
                          candidate
                        )
                      }
                    >
                      <div className="candidate-avatar">
                        {candidate.name
                          ?.charAt(0)
                          ?.toUpperCase()}
                      </div>

                      <div>
                        <strong>
                          {
                            candidate.name
                          }
                        </strong>

                        <span>
                          {
                            candidate.party
                          }

                          {candidate.party_abbreviation
                            ? ` • ${candidate.party_abbreviation}`
                            : ""}
                        </span>
                      </div>
                    </button>
                  )
                )}
              </div>
            ) : (
              <div className="empty-state">
                No candidates have
                been added yet.
              </div>
            )}

            {user.role === "VOTER" &&
              selectedElection.status === "ACTIVE" &&
              selectedCandidate && (
                <div className="vote-box">
                  <div>
                    <span>
                      Selected Candidate
                    </span>

                    <strong>
                      {
                        selectedCandidate.name
                      }
                    </strong>
                  </div>

                  <button
                    className="primary-button"
                    onClick={castVote}
                    disabled={loading}
                  >
                    {loading
                      ? "Submitting..."
                      : "Cast Vote"}
                  </button>
                </div>
              )}

            {selectedElection.status !==
              "ACTIVE" && (
              <div className="info-box">
                Voting is not currently
                active for this election.
              </div>
            )}
          </section>

          <section className="results-card">
            <div className="section-heading">
              <div>
                <h2>
                  Election Results
                </h2>

                <p>
                  Current vote count.
                </p>
              </div>

              <button
                className="secondary-button"
                onClick={() =>
                  fetchResults(
                    selectedElection.id
                  )
                }
              >
                ↻ Refresh
              </button>
            </div>

            {resultsLoading ? (
              <div className="loading-state">
                Loading results...
              </div>
            ) : results?.results?.length ? (
              <div className="results-list">
                {results.results.map(
                  (result, index) => (
                    <div
                      className="result-row"
                      key={
                        result.candidate_id ||
                        index
                      }
                    >
                      <div>
                        <strong>
                          {
                            result.candidate
                          }
                        </strong>

                        {result.party && (
                          <span>
                            {
                              result.party
                            }
                          </span>
                        )}
                      </div>

                      <strong>
                        {
                          result.votes
                        }
                      </strong>
                    </div>
                  )
                )}
              </div>
            ) : (
              <div className="empty-state">
                No votes recorded yet.
              </div>
            )}

            {results?.total_votes !==
              undefined && (
              <div className="total-votes">
                Total Votes:{" "}
                <strong>
                  {
                    results.total_votes
                  }
                </strong>
              </div>
            )}
          </section>
        </main>
      </div>
    );
  }

  // ============================================================
  // VOTER HOME
  // ============================================================

  return (
    <div className="app">
      <header className="header">
        <div className="header-top">
          <div className="brand-small">
            <span>✓</span>
            Cloud Vote
          </div>

          <div className="user-area">
            <span>
              {user.username}
            </span>

            <span className="role-badge">
              VOTER
            </span>

            <button
              className="logout-button"
              onClick={logout}
            >
              Logout
            </button>
          </div>
        </div>

        <div className="header-content">
          <h1>
            State-Wise Elections
          </h1>

          <p>
            View elections and cast your
            vote securely.
          </p>
        </div>
      </header>

      <main className="container">
        {message && (
          <div
            className={`message ${messageType}`}
          >
            {message}
          </div>
        )}

        <div className="section-heading">
          <div>
            <h2>
              Available Elections
            </h2>

            <p>
              Select an election to view
              candidates and results.
            </p>
          </div>

          <button
            className="secondary-button"
            onClick={fetchElections}
            disabled={
              electionsLoading
            }
          >
            {electionsLoading
              ? "Loading..."
              : "↻ Refresh"}
          </button>
        </div>

        <ElectionList
          elections={elections}
          loading={electionsLoading}
          onOpen={openElection}
        />
      </main>
    </div>
  );
}

// ================================================================
// ELECTION LIST COMPONENT
// ================================================================

function ElectionList({
  elections,
  loading,
  onOpen,
  onEdit,
  onDelete,
  admin = false,
}) {
  if (loading) {
    return (
      <div className="loading-state">
        Loading elections...
      </div>
    );
  }

  if (!elections.length) {
    return (
      <div className="empty-state">
        <strong>
          No elections found.
        </strong>

        <span>
          Elections created by the
          administrator will appear here.
        </span>
      </div>
    );
  }

  return (
    <div className="election-grid">
      {elections.map((election) => (
        <div
          className="election-card"
          key={election.id}
        >
          <div className="election-card-top">
            <span
              className={`status-badge status-${String(
                election.status || ""
              ).toLowerCase()}`}
            >
              {election.status}
            </span>

            <span className="election-id">
              #{election.id}
            </span>
          </div>

          <h3>
            {election.title}
          </h3>

          <p>
            {election.description ||
              "No description available."}
          </p>

          <div className="election-info">
            <div>
              <span>
                State
              </span>

              <strong>
                {election.state}
              </strong>
            </div>

            <div>
              <span>
                Constituency
              </span>

              <strong>
                {election.constituency}
              </strong>
            </div>

            <div>
              <span>
                Start
              </span>

              <strong>
                {formatDateStatic(
                  election.start_time
                )}
              </strong>
            </div>

            <div>
              <span>
                End
              </span>

              <strong>
                {formatDateStatic(
                  election.end_time
                )}
              </strong>
            </div>
          </div>

          <div className="card-actions">
            <button
              className="primary-button"
              onClick={() =>
                onOpen(election.id)
              }
            >
              View Election
            </button>

            {admin && (
              <>
                <button
                  className="secondary-button"
                  onClick={() =>
                    onEdit(election)
                  }
                >
                  Edit
                </button>

                <button
                  className="danger-button"
                  onClick={() =>
                    onDelete(
                      election.id
                    )
                  }
                >
                  Delete
                </button>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// ================================================================
// STATIC DATE FORMATTER
// ================================================================

function formatDateStatic(value) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString();
}

export default App;
