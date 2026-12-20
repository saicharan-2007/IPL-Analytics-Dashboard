
document.addEventListener("DOMContentLoaded", () => {

    const seasonFilter = document.getElementById("seasonFilter");
    const teamFilter = document.getElementById("teamFilter");
    const chartAreas = document.querySelectorAll(".chart-placeholder");
    const statValues = document.querySelectorAll(".stat-card h3");

    let charts = [];

    Chart.defaults.font.family = "Inter";
    Chart.defaults.color = "#8791a5";

    // PREMIUM CHART TOOLTIP STYLING
    Chart.defaults.plugins.tooltip.backgroundColor = "#172238";
    Chart.defaults.plugins.tooltip.titleColor = "#ff8a50";
    Chart.defaults.plugins.tooltip.bodyColor = "#ffffff";
    Chart.defaults.plugins.tooltip.padding = 12;
    Chart.defaults.plugins.tooltip.cornerRadius = 10;
    Chart.defaults.plugins.tooltip.displayColors = true;
    Chart.defaults.plugins.tooltip.boxPadding = 5;

    async function loadDashboard() {

        const season = seasonFilter.value;
        const team = teamFilter.value;

        try {
            const response = await fetch(
                `/api/dashboard?season=${encodeURIComponent(season)}&team=${encodeURIComponent(team)}`
            );

            if (!response.ok) {
                throw new Error("Failed to load dashboard data");
            }

            const data = await response.json();

            // Update live filter status
            const filterStatus = document.getElementById("filterStatus");

            if (season === "all" && team === "all") {
                filterStatus.textContent = "Showing all IPL statistics";
            } else {
                const seasonText = season === "all" ? "All Seasons" : season;
                const teamText = team === "all" ? "All Teams" : team;

                filterStatus.textContent =
                    `Showing: ${seasonText} | ${teamText}`;
            }

            // Populate season dropdown
            if (seasonFilter.options.length === 1) {
                data.seasons.forEach(item => {
                    const option = document.createElement("option");
                    option.value = item;
                    option.textContent = item;
                    seasonFilter.appendChild(option);
                });
            }

            // Populate team dropdown
            if (teamFilter.options.length === 1) {
                data.teams.forEach(item => {
                    const option = document.createElement("option");
                    option.value = item;
                    option.textContent = item;
                    teamFilter.appendChild(option);
                });
            }

            // Update statistics
            statValues[0].textContent =
                data.matches_count.toLocaleString("en-IN");

            statValues[1].textContent =
                data.deliveries_count.toLocaleString("en-IN");

            document.getElementById("totalRuns").textContent =
                data.total_runs.toLocaleString("en-IN");

            document.getElementById("totalWickets").textContent =
                data.total_wickets.toLocaleString("en-IN");

            document.getElementById("totalSeasons").textContent =
                data.total_seasons;

            document.getElementById("totalTeams").textContent =
                data.total_teams;

            // Remove previous charts
            charts.forEach(chart => chart.destroy());
            charts = [];

            // 1. Matches Per Season
            const seasonCanvas = document.createElement("canvas");
            chartAreas[0].replaceChildren(seasonCanvas);

            charts.push(new Chart(seasonCanvas, {
                type: "bar",
                data: {
                    labels: data.matches_per_season.map(item => item.season),
                    datasets: [{
                        label: "Matches",
                        data: data.matches_per_season.map(item => item.total_matches),
                        backgroundColor: "#ff8a50",
                        borderRadius: 6
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        y: { beginAtZero: true },
                        x: { grid: { display: false } }
                    }
                }
            }));

            // 2. Top Run Scorers
            const batsmenCanvas = document.createElement("canvas");
            chartAreas[1].replaceChildren(batsmenCanvas);

            charts.push(new Chart(batsmenCanvas, {
                type: "bar",
                data: {
                    labels: data.top_batsmen.map(item => item.batter),
                    datasets: [{
                        label: "Runs",
                        data: data.top_batsmen.map(item => item.total_runs),
                        backgroundColor: "#3985f7",
                        borderRadius: 6
                    }]
                },
                options: {
                    indexAxis: "y",
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        x: { beginAtZero: true },
                        y: { grid: { display: false } }
                    }
                }
            }));

            // 3. Most Successful Teams
            const teamsCanvas = document.createElement("canvas");
            chartAreas[2].replaceChildren(teamsCanvas);

            charts.push(new Chart(teamsCanvas, {
                type: "doughnut",
                data: {
                    labels: data.top_teams.map(item => item.winner),
                    datasets: [{
                        data: data.top_teams.map(item => item.total_wins),
                        backgroundColor: [
                            "#ff6b24", "#3985f7", "#20aa78",
                            "#8765df", "#f3b33d", "#e45b75",
                            "#36b7c5", "#9aabbf", "#db8a50", "#64748b"
                        ],
                        borderWidth: 2,
                        borderColor: "#ffffff"
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: "bottom" }
                    }
                }
            }));

            // 4. Top Wicket Takers
            const bowlersCanvas = document.createElement("canvas");
            chartAreas[3].replaceChildren(bowlersCanvas);

            charts.push(new Chart(bowlersCanvas, {
                type: "bar",
                data: {
                    labels: data.top_bowlers.map(item => item.bowler),
                    datasets: [{
                        label: "Wickets",
                        data: data.top_bowlers.map(item => item.total_wickets),
                        backgroundColor: "#20aa78",
                        borderRadius: 6
                    }]
                },
                options: {
                    indexAxis: "y",
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        x: { beginAtZero: true },
                        y: { grid: { display: false } }
                    }
                }
            }));

            // 5. Toss Decisions
            const tossCanvas = document.createElement("canvas");
            chartAreas[4].replaceChildren(tossCanvas);

            charts.push(new Chart(tossCanvas, {
                type: "pie",
                data: {
                    labels: data.toss_decisions.map(item => item.toss_decision),
                    datasets: [{
                        data: data.toss_decisions.map(item => item.total),
                        backgroundColor: ["#3985f7", "#ff6b24"],
                        borderWidth: 3,
                        borderColor: "#ffffff"
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: "bottom" }
                    }
                }
            }));

            // 6. Player of the Match Leaders
            const awardsCanvas = document.createElement("canvas");
            document.getElementById("playerAwardsChart")
                .replaceWith(awardsCanvas);
            awardsCanvas.id = "playerAwardsChart";

            charts.push(new Chart(awardsCanvas, {
                type: "bar",
                data: {
                    labels: data.top_player_awards.map(
                        item => item.player_of_match
                    ),
                    datasets: [{
                        label: "Player of the Match Awards",
                        data: data.top_player_awards.map(
                            item => item.total_awards
                        ),
                        backgroundColor: "#ff8a50",
                        borderRadius: 6
                    }]
                },
                options: {
                    indexAxis: "y",
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false }
                    },
                    scales: {
                        x: { beginAtZero: true },
                        y: { grid: { display: false } }
                    }
                }
            }));

            console.log("IPL dashboard updated successfully!");

        } catch (error) {
            console.error("Dashboard loading error:", error);
        }
    }

    // Listen to both filters
    seasonFilter.addEventListener("change", loadDashboard);
    teamFilter.addEventListener("change", loadDashboard);

    // Reset both filters
    document.getElementById("resetFilters").addEventListener("click", () => {
        seasonFilter.value = "all";
        teamFilter.value = "all";
        loadDashboard();
    });

    // Initial dashboard loading
    loadDashboard();

});
