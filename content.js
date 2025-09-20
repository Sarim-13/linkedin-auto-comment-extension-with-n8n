const injectedPosts = new WeakMap();

// Toast Notification
function showToast(message) {
  const toast = document.createElement('div');
  toast.innerText = message;
  toast.style = 'position:fixed;top:20px;right:20px;background:#4caf50;color:white;padding:10px 20px;border-radius:8px;z-index:9999;';
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}

function injectUI() {
  const posts = document.querySelectorAll(".feed-shared-update-v2");

  posts.forEach(post => {
    if (injectedPosts.has(post)) return;

    const div = document.createElement("div");
    div.className = "auto-comment-generator";
    div.innerHTML = `
      <h3>Generate Comment</h3>
      <label>Tone:
        <select class="comment-tone">
          <option>Professional</option>
          <option>Supportive</option>
          <option>Friendly</option>
          <option>Impulsive</option>
          <option>Casual</option>
        </select>
      </label>
      <br>
      <textarea class="generated-comment" rows="3" placeholder="Generated comment will appear here..." readonly></textarea>
      <br>
      <button class="generate-comment-btn">Generate</button>
      <button class="post-comment-btn">Post Comment</button>
    `;
    post.appendChild(div);
    injectedPosts.set(post, true);

    const generateBtn = div.querySelector(".generate-comment-btn");
    const postBtn = div.querySelector(".post-comment-btn");
    const commentBox = div.querySelector(".generated-comment");

    // Generate comment via n8n webhook
    generateBtn.addEventListener("click", async () => {
      const tone = div.querySelector(".comment-tone").value;
      const captionEl = post.querySelector(".feed-shared-update-v2__description");
      const caption = captionEl ? captionEl.innerText : "";
      commentBox.value = "Generating...";

      try {
        const response = await fetch("https://sarimsamad.app.n8n.cloud/webhook/linkedin-comment", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: { caption, tone }, user_info: { id: "LINKEDIN_USER_ID" } })
        });
        const data = await response.json();
        commentBox.value = data.comment || "No comment received";
      } catch (err) {
        commentBox.value = "Error generating comment";
        console.error("n8n request failed:", err);
      }
    });

    // Post comment with success detection
    postBtn.addEventListener("click", async () => {
      const generatedComment = commentBox.value.trim();
      if (!generatedComment) return alert("Generate a comment first!");

      // Open comment box if closed
      let nativeInput = post.querySelector('div[contenteditable="true"]');
      if (!nativeInput) {
        const openBtn = post.querySelector('button[aria-label*="Leave a comment"]');
        if (openBtn) {
          openBtn.click();
          await new Promise(r => setTimeout(r, 500));
          nativeInput = post.querySelector('div[contenteditable="true"]');
        }
      }
      if (!nativeInput) return alert("Comment box not found!");

      // Insert comment React-friendly
      nativeInput.focus();
      nativeInput.innerHTML = "";
      document.execCommand("insertText", false, generatedComment);
      nativeInput.dispatchEvent(new InputEvent("input", { bubbles: true }));

      // Observe for successful comment
      const commentList = post.querySelector(".comments-comments-list");
      if (commentList) {
        const observer = new MutationObserver((mutations, obs) => {
          for (let m of mutations) {
            for (let node of m.addedNodes) {
              if (node.nodeType === 1 && node.innerText.includes(generatedComment)) {
                showToast("🎉 Congrats! Comment posted successfully.");
                commentBox.value = "";
                obs.disconnect();
              }
            }
          }
        });
        observer.observe(commentList, { childList: true, subtree: true });
      }

      // Click LinkedIn real Post button
      const postButton = post.querySelector('button[aria-label="Post comment"]');
      if (postButton) postButton.click();
    });
  });
}

// Observe dynamically loaded posts
const observer = new MutationObserver(injectUI);
observer.observe(document.body, { childList: true, subtree: true });
injectUI();
