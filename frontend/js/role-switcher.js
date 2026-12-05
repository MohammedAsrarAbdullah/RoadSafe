// Demo role switcher (not a login). Changing the user reloads the page.
RS.session.then(({users, user}) => {
    const header = document.querySelector(".header-right");
    if (!header) return;
    if (!user) {
        RS.notice("No users found. Run: npm run setup, then npm start.");
        return;
    }
    const wrap = document.createElement("label");
    wrap.className = "rs-role";
    wrap.innerHTML = `<i class="fa-solid fa-user"></i><span class="rs-sr">Active user</span>
        <select>${RS.options(users.map(u => [u.id, `${u.name} (${u.role})`]), user.id)}</select>`;
    wrap.querySelector("select").onchange = event => {
        RS.setUser(event.target.value);
        location.reload();
    };
    header.querySelector(".profile-avatar")?.remove();
    header.appendChild(wrap);
    const admin = document.querySelector('[data-nav="admin"]');
    if (admin) admin.hidden = user.role !== "admin";
});
