// script.js
Promise.all([
  d3.csv("data/results.csv"),
  d3.csv("data/constructors.csv"),
  d3.csv("data/races.csv")
]).then(([results, constructors, races]) => {

  // ---- Convert Data ----
  results.forEach(d => d.points = +d.points);
  races.forEach(d => d.year = +d.year);

  // ---- Lookup Maps ----
  const constructorMap = new Map();
  constructors.forEach(d => constructorMap.set(d.constructorId, d.name));

  const raceMap = new Map();
  races.forEach(d => raceMap.set(d.raceId, d.year));

  // ---- Merge ----
  let merged = results.map(d => ({
    team: constructorMap.get(d.constructorId),
    year: raceMap.get(d.raceId),
    points: d.points
  }));

  // ---- Filter for years 2000 onward ----
  merged = merged.filter(d => d.year >= 2000);

  // ---- Aggregate ----
  const nested = d3.rollups(
    merged,
    v => d3.sum(v, d => d.points),
    d => d.team,
    d => d.year
  );

  const finalData = [];
  nested.forEach(([team, years]) => {
    years.forEach(([year, points]) => {
      finalData.push({ team, year, points });
    });
  });

  // ---- SVG Setup ----
  const svg = d3.select("svg");
  const width = +svg.attr("width");
  const height = +svg.attr("height");

  const margin = { top: 20, right: 150, bottom: 50, left: 60 };

  // ---- Checkered Background ----
  const defs = svg.append("defs");

  const pattern = defs.append("pattern")
  .attr("id", "checkered")
  .attr("width", 20)
  .attr("height", 20)
  .attr("patternUnits", "userSpaceOnUse");

  pattern.append("rect")
  .attr("width", 10)
  .attr("height", 10)
  .attr("fill", "#ffffff");

  pattern.append("rect")
  .attr("x", 10)
  .attr("y", 10)
  .attr("width", 10)
  .attr("height", 10)
  .attr("fill", "#ffffff");

  // Base dark background
  svg.append("rect")
  .attr("width", width)
  .attr("height", height)
  .attr("fill", "#0a0a0a");

  // Checkered overlay (ON TOP of dark)
  svg.append("rect")
  .attr("width", width)
  .attr("height", height)
  .attr("fill", "url(#checkered)")
  .attr("opacity", 0.08);

  // ---- Scales ----
  const x = d3.scaleLinear()
    .domain([2000, d3.max(finalData, d => d.year)]) // start at 2000
    .range([margin.left, width - margin.right]);

  const y = d3.scaleLinear()
    .domain([0, d3.max(finalData, d => d.points)])
    .range([height - margin.bottom, margin.top]);

  const teams = Array.from(new Set(finalData.map(d => d.team)));

  const color = d3.scaleOrdinal()
    .domain(teams)
    .range([
      "#e10600", "#00d2be", "#1e41ff",
      "#ff8700", "#007d34", "#f7ef00", "#ff1493"
    ]);

  // ---- Axes ----
  svg.append("g")
    .attr("transform", `translate(0,${height - margin.bottom})`)
    .call(d3.axisBottom(x).tickFormat(d3.format("d")))
    .style("color", "white");

  svg.append("g")
    .attr("transform", `translate(${margin.left},0)`)
    .call(d3.axisLeft(y))
    .style("color", "white");

  // ---- Axis Labels ----

  // X-axis label
  svg.append("text")
    .attr("x", width / 2)
    .attr("y", height - 10)
    .attr("text-anchor", "middle")
    .style("fill", "white")
    .style("font-size", "14px")
    .text("Year");

  // Y-axis label
  svg.append("text")
    .attr("x", -height / 2)
    .attr("y", 20)
    .attr("transform", "rotate(-90)")
    .attr("text-anchor", "middle")
    .style("fill", "white")
    .style("font-size", "14px")
    .text("Points");

  // ---- Group Data ----
  const teamData = d3.group(finalData, d => d.team);

  const line = d3.line()
    .x(d => x(d.year))
    .y(d => y(d.points));

  const paths = [];

  // ---- Draw Lines ----
  teamData.forEach((values, team) => {
    values.sort((a,b) => a.year - b.year);

    const path = svg.append("path")
      .datum(values)
      .attr("class", "team-line")
      .attr("fill", "none")
      .attr("stroke", color(team))
      .attr("stroke-width", 2)
      .attr("d", line);

    paths.push({ team, path });
  });

  // ---- Tooltip ----
  const tooltip = d3.select("body")
    .append("div")
    .attr("class", "tooltip")
    .style("position", "absolute")
    .style("background", "#000")
    .style("color", "#fff")
    .style("padding", "6px")
    .style("border", "1px solid #fff")
    .style("border-radius", "4px")
    .style("pointer-events", "none")
    .style("opacity", 0);
  
  // ---- Dots ----
  svg.selectAll(".dot")
    .data(finalData)
    .enter()
    .append("circle")
    .attr("cx", d => x(d.year))
    .attr("cy", d => y(d.points))
    .attr("r", 3)
    .attr("fill", d => color(d.team))
    .on("mouseover", (event, d) => {
      tooltip.style("opacity", 1)
        .html(`<strong>${d.team}</strong><br>Year: ${d.year}<br>Points: ${d.points}`);
    })
    .on("mousemove", (event) => {
      tooltip.style("left", (event.pageX + 10) + "px")
        .style("top", (event.pageY - 20) + "px");
    })
    .on("mouseout", () => {
      tooltip.style("opacity", 0);
    });

  // ---- Legend (CLICK TO ISOLATE TEAM) ----
  const legend = svg.append("g")
    .attr("class", "legend")
    .attr("transform", `translate(${width - margin.right + 20},${margin.top})`);

  let selectedTeam = null;

  teams.forEach((team, i) => {
    const g = legend.append("g")
      .attr("transform", `translate(0, ${i * 20})`)
      .style("cursor", "pointer")
      .on("click", () => {

        if (selectedTeam === team) {
          // Reset
          selectedTeam = null;

          paths.forEach(p => {
            p.path.style("display", "block");
          });

          svg.selectAll("circle")
            .style("display", "block");

          legend.selectAll("text")
            .style("font-weight", "normal");

        } else {
          selectedTeam = team;

          paths.forEach(p => {
            p.path.style("display", p.team === team ? "block" : "none");
          });

          svg.selectAll("circle")
            .style("display", d => d.team === team ? "block" : "none");

          legend.selectAll("text")
            .style("font-weight", t => t === team ? "bold" : "normal");
        }
      });

    g.append("rect")
      .attr("width", 15)
      .attr("height", 15)
      .attr("fill", color(team));

    g.append("text")
      .attr("x", 20)
      .attr("y", 12)
      .text(team)
      .style("font-size", "12px")
      .style("fill", "white");
  });

}).catch(err => console.error(err));