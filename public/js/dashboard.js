document.addEventListener("DOMContentLoaded", () => {
    const cards = document.querySelectorAll(".dashboard-card");

    cards.forEach((card, i) => {
        setTimeout(() => {
            card.classList.add("show");
        }, i * 200);
    });
});
