
from flask import Flask, render_template, jsonify, request
import sqlite3
import os

app = Flask(__name__)

DB_PATH = os.path.join(os.path.dirname(__file__), "ipl_database.db")


# DATABASE CONNECTION
def get_db_connection():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


# HOME PAGE
@app.route("/")
def home():
    conn = get_db_connection()

    matches_count = conn.execute(
        "SELECT COUNT(*) FROM matches"
    ).fetchone()[0]

    deliveries_count = conn.execute(
        "SELECT COUNT(*) FROM deliveries"
    ).fetchone()[0]

    conn.close()

    return render_template(
        "index.html",
        matches_count=matches_count,
        deliveries_count=deliveries_count
    )


# DASHBOARD API
@app.route("/api/dashboard")
def dashboard_data():

    conn = get_db_connection()

    season = request.args.get("season", "all")
    team = request.args.get("team", "all")

    # AVAILABLE SEASONS
    seasons = conn.execute("""
        SELECT season
        FROM matches
        WHERE season IS NOT NULL
        GROUP BY season
        ORDER BY MIN(date)
    """).fetchall()

    # AVAILABLE TEAMS
    teams = conn.execute("""
        SELECT team1 AS team
        FROM matches
        WHERE team1 IS NOT NULL

        UNION

        SELECT team2 AS team
        FROM matches
        WHERE team2 IS NOT NULL

        ORDER BY team
    """).fetchall()

    # BUILD MATCH FILTERS
    conditions = []
    params = []

    if season != "all":
        conditions.append("m.season = ?")
        params.append(season)

    if team != "all":
        conditions.append("(m.team1 = ? OR m.team2 = ?)")
        params.extend([team, team])

    where_clause = (
        "WHERE " + " AND ".join(conditions)
        if conditions else ""
    )

    # TOTAL MATCHES
    matches_count = conn.execute(
        f"""
        SELECT COUNT(*)
        FROM matches m
        {where_clause}
        """,
        params
    ).fetchone()[0]

    # DELIVERY FILTERS
    delivery_conditions = list(conditions)
    delivery_params = list(params)

    if team != "all":
        delivery_conditions.append(
            "(d.batting_team = ? OR d.bowling_team = ?)"
        )
        delivery_params.extend([team, team])

    delivery_where = (
        "WHERE " + " AND ".join(delivery_conditions)
        if delivery_conditions else ""
    )

    # TOTAL DELIVERIES
    deliveries_count = conn.execute(f"""
        SELECT COUNT(*)
        FROM deliveries d
        JOIN matches m ON d.match_id = m.id
        {delivery_where}
    """, delivery_params).fetchone()[0]

    # TOTAL RUNS
    total_runs = conn.execute(f"""
        SELECT COALESCE(SUM(d.total_runs), 0)
        FROM deliveries d
        JOIN matches m ON d.match_id = m.id
        {delivery_where}
    """, delivery_params).fetchone()[0]

    # TOTAL WICKETS
    total_wickets = conn.execute(f"""
        SELECT COUNT(*)
        FROM deliveries d
        JOIN matches m ON d.match_id = m.id
        {delivery_where}
        {"AND" if delivery_where else "WHERE"}
        d.dismissal_kind IN (
            'caught', 'bowled', 'lbw',
            'caught and bowled', 'stumped',
            'hit wicket'
        )
    """, delivery_params).fetchone()[0]

    # TOTAL SEASONS IN FILTERED DATA
    total_seasons = conn.execute(f"""
        SELECT COUNT(DISTINCT m.season)
        FROM matches m
        {where_clause}
    """, params).fetchone()[0]

    # TOTAL TEAMS IN FILTERED DATA
    total_teams = conn.execute(f"""
        SELECT COUNT(DISTINCT team)
        FROM (
            SELECT m.team1 AS team
            FROM matches m
            {where_clause}

            UNION

            SELECT m.team2 AS team
            FROM matches m
            {where_clause}
        )
        WHERE team IS NOT NULL
    """, params + params).fetchone()[0]

    # MATCHES PER SEASON
    matches_per_season = conn.execute(f"""
        SELECT m.season, COUNT(*) AS total_matches
        FROM matches m
        {where_clause}
        GROUP BY m.season
        ORDER BY MIN(m.date)
    """, params).fetchall()

    # TOP BATSMEN
    batting_conditions = list(conditions)
    batting_params = list(params)

    if team != "all":
        batting_conditions.append("d.batting_team = ?")
        batting_params.append(team)

    batting_where = (
        "WHERE " + " AND ".join(batting_conditions)
        if batting_conditions else ""
    )

    top_batsmen = conn.execute(f"""
        SELECT d.batter, SUM(d.batsman_runs) AS total_runs
        FROM deliveries d
        JOIN matches m ON d.match_id = m.id
        {batting_where}
        GROUP BY d.batter
        ORDER BY total_runs DESC
        LIMIT 10
    """, batting_params).fetchall()

    # MOST SUCCESSFUL TEAMS
    top_teams = conn.execute(f"""
        SELECT m.winner, COUNT(*) AS total_wins
        FROM matches m
        {where_clause}
        {"AND" if where_clause else "WHERE"}
        m.winner IS NOT NULL
        GROUP BY m.winner
        ORDER BY total_wins DESC
        LIMIT 10
    """, params).fetchall()

    # TOP BOWLERS
    bowling_conditions = list(conditions)
    bowling_params = list(params)

    if team != "all":
        bowling_conditions.append("d.bowling_team = ?")
        bowling_params.append(team)

    bowling_where = (
        "WHERE " + " AND ".join(bowling_conditions)
        if bowling_conditions else ""
    )

    top_bowlers = conn.execute(f"""
        SELECT d.bowler, COUNT(*) AS total_wickets
        FROM deliveries d
        JOIN matches m ON d.match_id = m.id
        {bowling_where}
        {"AND" if bowling_where else "WHERE"}
        d.dismissal_kind IN (
            'caught', 'bowled', 'lbw',
            'caught and bowled', 'stumped',
            'hit wicket'
        )
        GROUP BY d.bowler
        ORDER BY total_wickets DESC
        LIMIT 10
    """, bowling_params).fetchall()

    # PLAYER OF THE MATCH LEADERS
    top_player_awards = conn.execute(f"""
        SELECT m.player_of_match, COUNT(*) AS total_awards
        FROM matches m
        {where_clause}
        {"AND" if where_clause else "WHERE"}
        m.player_of_match IS NOT NULL
        GROUP BY m.player_of_match
        ORDER BY total_awards DESC
        LIMIT 10
    """, params).fetchall()


    # TOSS DECISIONS
    toss_decisions = conn.execute(f"""
        SELECT m.toss_decision, COUNT(*) AS total
        FROM matches m
        {where_clause}
        {"AND" if where_clause else "WHERE"}
        m.toss_decision IS NOT NULL
        GROUP BY m.toss_decision
    """, params).fetchall()

    conn.close()

    # RETURN DASHBOARD DATA
    return jsonify({

        "seasons": [row["season"] for row in seasons],

        "teams": [row["team"] for row in teams],

        "selected_season": season,

        "selected_team": team,

        "matches_count": matches_count,

        "deliveries_count": deliveries_count,

        "total_runs": total_runs,

        "total_wickets": total_wickets,

        "total_seasons": total_seasons,

        "total_teams": total_teams,

        "matches_per_season": [
            dict(row) for row in matches_per_season
        ],

        "top_batsmen": [
            dict(row) for row in top_batsmen
        ],

        "top_teams": [
            dict(row) for row in top_teams
        ],

        "top_bowlers": [
            dict(row) for row in top_bowlers
        ],


        "top_player_awards": [
            dict(row) for row in top_player_awards
        ],


        "toss_decisions": [
            dict(row) for row in toss_decisions
        ]
    })


# RUN FLASK APPLICATION
if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)
