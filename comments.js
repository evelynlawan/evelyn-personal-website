
// =============================
// FIREBASE IMPORTS
// =============================

import { initializeApp } from
    "https://www.gstatic.com/firebasejs/12.6.0/firebase-app.js";

import {
    getFirestore,
    collection,
    doc,
    setDoc,
    deleteDoc,
    getDoc,
    onSnapshot,
    query,
    orderBy,
    limit,
    serverTimestamp,
    writeBatch
} from
    "https://www.gstatic.com/firebasejs/12.6.0/firebase-firestore.js";

import {
    getAuth,
    signInAnonymously
} from
    "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";


// =============================
// FIREBASE CONFIGURATION
// =============================

const firebaseConfig = {
    apiKey: "AIzaSyDMc7c8Q1_Ul9cxVgPcO0OaiMKqPms0WdU",
    authDomain: "evelyn-personal-website.firebaseapp.com",
    projectId: "evelyn-personal-website",
    storageBucket: "evelyn-personal-website.firebasestorage.app",
    messagingSenderId: "1013248558521",
    appId: "1:1013248558521:web:2184cb3a7729605b81a268",
    measurementId: "G-D624E985ZB"
};


// Initialize Firebase

const app = initializeApp(firebaseConfig);

const db = getFirestore(app);

const auth = getAuth(app);


// =============================
// HTML ELEMENTS
// =============================

const commentForm = document.getElementById("commentForm");

const visitorName = document.getElementById("visitorName");

const visitorEmail = document.getElementById("visitorEmail");

const visitorComment = document.getElementById("visitorComment");

const submitComment = document.getElementById("submitComment");

const commentsList = document.getElementById("commentsList");

const firebaseStatus = document.getElementById("firebaseStatus");


// =============================
// BASIC EMOJI REACTIONS
// =============================

const reactionEmojis = ["❤️", "😂", "😍", "🥺", "👍"];

let currentUser = null;

let reactionUnsubscribers = [];


// =============================
// MASK VISITOR NAME
// Example: Evelyn -> Ev****
// =============================

function maskName(name) {

    const firstTwoLetters = name.trim().slice(0, 2);

    return firstTwoLetters + "****";

}


// =============================
// DATE FORMAT
// =============================

function formatDate(timestamp) {

    if (!timestamp) {
        return "Just now";
    }

    const date = timestamp.toDate();

    return date.toLocaleString("en-MY", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit"
    });

}


// =============================
// FIREBASE CONNECTION
// =============================

async function startWebsite() {

    try {

        await signInAnonymously(auth);

        currentUser = auth.currentUser;

        submitComment.disabled = false;

        // Do not display Connecting / Connected messages
        firebaseStatus.textContent = "";

        loadComments();

    } catch (error) {

        console.error("Firebase connection error:", error);

        firebaseStatus.textContent =
            "Unable to connect: " + error.code;

        submitComment.disabled = true;

    }

}


// =============================
// SUBMIT COMMENT
// =============================

commentForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    if (!currentUser) {
        firebaseStatus.textContent =
            "Please wait before posting your comment.";
        return;
    }

    const fullName = visitorName.value.trim();

    const email = visitorEmail.value.trim();

    const commentText = visitorComment.value.trim();

    if (!fullName || !email || !commentText) {
        alert("Please complete all fields.");
        return;
    }

    if (commentText.length > 1000) {
        alert("Your comment must not exceed 1000 characters.");
        return;
    }

    submitComment.disabled = true;

    submitComment.textContent = "Posting...";

    firebaseStatus.textContent = "";

    try {

        const commentId = doc(collection(db, "publicComments")).id;

        const batch = writeBatch(db);

        // Public comment
        batch.set(
            doc(db, "publicComments", commentId),
            {
                displayName: maskName(fullName),
                comment: commentText,
                createdAt: serverTimestamp()
            }
        );

        // Private information
        batch.set(
            doc(db, "privateComments", commentId),
            {
                fullName: fullName,
                email: email,
                comment: commentText,
                createdAt: serverTimestamp()
            }
        );

        await batch.commit();

        commentForm.reset();

        firebaseStatus.textContent =
            "Your comment has been posted!";

    } catch (error) {

        console.error("Comment submission error:", error);

        firebaseStatus.textContent =
            "Unable to post comment: " +
            error.code + " — " + error.message;

    } finally {

        submitComment.disabled = false;

        submitComment.textContent = "Post Comment";

    }

});


// =============================
// LOAD PUBLIC COMMENTS
// =============================

function loadComments() {

    const commentsQuery = query(
        collection(db, "publicComments"),
        orderBy("createdAt", "desc"),
        limit(50)
    );

    onSnapshot(
        commentsQuery,

        function (snapshot) {

            // Stop old reaction listeners
            reactionUnsubscribers.forEach(unsubscribe => unsubscribe());

            reactionUnsubscribers = [];

            commentsList.innerHTML = "";

            if (snapshot.empty) {

                commentsList.innerHTML = `
                    <p class="empty-message">
                        No comments yet. Be the first to leave a comment!
                    </p>
                `;

                return;

            }

            snapshot.forEach(function (documentSnapshot) {

                const comment = documentSnapshot.data();

                const commentId = documentSnapshot.id;

                createCommentCard(commentId, comment);

            });

        },

        function (error) {

            console.error("Comments loading error:", error);

            firebaseStatus.textContent =
                "Unable to load comments: " +
                error.code + " — " + error.message;

        }
    );

}


// =============================
// CREATE COMMENT CARD
// =============================

function createCommentCard(commentId, comment) {

    const card = document.createElement("div");

    card.className = "comment-card";

    // Comment header
    const top = document.createElement("div");

    top.className = "comment-top";

    const name = document.createElement("span");

    name.className = "comment-name";

    name.textContent = comment.displayName || "Visitor";

    const date = document.createElement("span");

    date.className = "comment-date";

    date.textContent = formatDate(comment.createdAt);

    top.appendChild(name);

    top.appendChild(date);


    // Comment text
    const message = document.createElement("p");

    message.className = "comment-text";

    message.textContent = comment.comment || "";


    // Reaction section
    const reactionContainer = document.createElement("div");

    reactionContainer.className = "reaction-container";


    card.appendChild(top);

    card.appendChild(message);

    card.appendChild(reactionContainer);

    commentsList.appendChild(card);


    // Listen for reactions
    listenToReactions(commentId, reactionContainer);

}


// =============================
// LISTEN TO REACTIONS
// =============================

function listenToReactions(commentId, container) {

    const reactionsRef = collection(
        db,
        "publicComments",
        commentId,
        "reactions"
    );

    const unsubscribe = onSnapshot(reactionsRef, function (snapshot) {

        const counts = {};

        let myReaction = null;

        reactionEmojis.forEach(emoji => {
            counts[emoji] = 0;
        });

        snapshot.forEach(function (reactionDoc) {

            const reaction = reactionDoc.data();

            if (counts[reaction.emoji] !== undefined) {
                counts[reaction.emoji]++;
            }

            if (reactionDoc.id === currentUser.uid) {
                myReaction = reaction.emoji;
            }

        });


        // Refresh reaction buttons
        container.innerHTML = "";

        reactionEmojis.forEach(function (emoji) {

            const button = document.createElement("button");

            button.type = "button";

            button.className = "reaction-button";

            if (myReaction === emoji) {
                button.classList.add("selected");
            }

            button.textContent = emoji + " " + counts[emoji];

            button.addEventListener("click", function () {

                handleReaction(commentId, emoji);

            });

            container.appendChild(button);

        });

    }, function (error) {

        console.error("Reaction loading error:", error);

    });

    reactionUnsubscribers.push(unsubscribe);

}


// =============================
// ADD / CHANGE / REMOVE REACTION
// =============================

async function handleReaction(commentId, emoji) {

    if (!currentUser) {
        return;
    }

    const reactionRef = doc(
        db,
        "publicComments",
        commentId,
        "reactions",
        currentUser.uid
    );

    try {

        const existingReaction = await getDoc(reactionRef);

        if (
            existingReaction.exists() &&
            existingReaction.data().emoji === emoji
        ) {

            // Click the same emoji again to remove it
            await deleteDoc(reactionRef);

        } else {

            // Add a new reaction or change an existing one
            await setDoc(reactionRef, {
                emoji: emoji,
                uid: currentUser.uid
            });

        }

    } catch (error) {

        console.error("Reaction error:", error);

        firebaseStatus.textContent =
            "Unable to save reaction: " +
            error.code + " — " + error.message;

    }

}


// =============================
// START WEBSITE
// =============================

submitComment.disabled = true;

startWebsite();
