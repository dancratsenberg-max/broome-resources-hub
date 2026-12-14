
var ENDICOTT = {"Monday": ["Andrews Ave.", "Badger Ave.", "Basset Ave.", "Booth Ave.", "Casterline Ave.", "Central St. 500 Through 516", "Chestnut St.", "Church St. 400 And 500 Blocks", "Clara St.", "Davis Ave.", "Dickson St. 500 Block", "Duane Ave.", "Dudley Ave.", "Edward St. E.", "Edward St. W.", "Exchange Ave.", "Firth St.", "Hannah St.", "Hazel Ave.", "High Ave.", "Hunt Ave.", "Keeler St.", "Liberty Ave.", "Lillian Ave.", "Loder Ave.", "Main St. E. 100 Through 900 Blocks", "Main St. W. 100 Through 500 Blocks And 601", "Marcella St. 500 Block", "Marion St.", "Mechanic Ave.", "Mersereau Ave.", "Moss Ave.", "Mountain View Dr.", "Nanticoke Ave.", "North St. 200 Through 400 Blocks", "Oak Ave.", "Overlook Terr.", "Paden St. 500 Block", "Page Ave. 100 And 200 Blocks", "Pinecrest Rd.", "Prospect St.", "River Terr.", "South St.", "Sunset Terr.", "Union St. E.", "Union St. W.", "Valley St. E.", "Valley St. W.", "Vestal Ave. 100, 300 And 400 Blocks And West Side Of 200 Block", "Washington Ave. Alleys Behind 10 And 100 Blocks", "Wheeler Pl."], "Tuesday": ["Ash Ave.", "Barnes Ave.", "Bermond Ave. 100 Through 300 Blocks", "Birdsall St. 100 Block", "Carden St.", "Clark St.", "Cornell Ave. 10 Through 300 Block", "Cyprus Ln.", "Day Pl.", "Day St.", "Duane Ave. N. 100 And 200 Blocks", "Dwight Ave. 100 And 200 Blocks", "Ellis Ave.", "Franklin St. E. 100 Through 700 Blocks", "Franklin St. W. 100 Block And South Side Of 300 Block", "Governeurs Ln.", "Groats St.", "Jamaica Blvd.", "Jenkins St. 700 Through 1000 Block", "Jennings St. 100 Through 400 Blocks", "June St. 100 Block", "Liberty Ave. N.", "Loder Ave. N.", "Maple St. 300 And 400 Blocks", "Murphy Ave. 300 Block", "Nanticoke Ave. N. 10 Through 600 Blocks", "Nantucket Dr.", "Oak Ave. N.", "Oak Hill Ave. 10 Through 300 Blocks", "Overton St.", "Page Ave. N. East Side Of 10 Through 300 Blocks", "Pine St. From Oak Hill Avenue To Cornell Avenue, Traveling West", "Prince Edward Ct.", "Princess Ln.", "Robble Ave. 10 Through 300 Block", "Rosendale Dr.", "Skye Island Dr.", "Sliter Pl.", "Stoddard St.", "Watson Blvd. 700 Through 1000 Blocks", "Wendell St. E. 100 Block", "Wendell St. W. 100 Block", "Woodford Ave.", "Zimmer Ave."], "Wednesday": ["Adams Ave", "Arthur Ave", "Broad St", "Central St 518–541", "Cleveland Ave + Cleveland Ave N", "Evergreen Ave", "Fillmore Ave", "Florence St", "Garfield Ave", "Grant Ave", "Harrison Ave 10–200 blocks", "Jackson Ave", "Jefferson Ave", "Lincoln Ave", "Madison Ave", "Main St E 1200–1900 + 2000–2005", "McKinley Ave", "Monroe St", "North St 500–1900 + 2000–2004", "Park St", "Parsons Ave", "Riverview Dr 1300–1900 + 2001, 2003", "Roosevelt Ave", "Tracy St 1400–1900 + 2001–2005", "Vestal Ave east side of 100–200 blocks", "Waldo Ave", "Washington Ave 200 block"], "Thursday": ["Adams Ave N 100–300", "Arthur Ave N 100–300", "Elliott St 800 block", "Ethel St south side 800–900", "Hayes Ave 10–200", "Hill Ave 10–400", "Irving Ave 400–600", "Jackson Ave N 100–300", "Jenkins St 1300–1900 + south side 2100–2200", "McKinley Ave N 100–300", "Milan Ave 400–500", "Oak Hill Ave 400–600", "Odell Ave 10–600", "Pine Street from Oak Hill Avenue to McKinley traveling east", "Prescott Ave 400–500", "Rogers Ave 100–300", "Roosevelt Ave N 100–300", "Squires Ave 100–400", "Taft Ave 100–200", "Taylor Ave 100–200", "Washington Ave alleys behind 10–100 blocks", "Watson Blvd 1200–2200 + 2300–2302", "Witherill St 1200–2200 + 2300–2303"]};
(function(){
  var host = document.getElementById("endlists");
  Object.keys(ENDICOTT).forEach(function(day){
    var d = document.createElement("details");
    var s = document.createElement("summary");
    s.textContent = day + " streets (" + ENDICOTT[day].length + ")";
    d.appendChild(s);
    var p = document.createElement("p");
    p.textContent = ENDICOTT[day].join("; ") + ".";
    d.appendChild(p);
    host.appendChild(d);
  });
  var inp = document.getElementById("findstreet"), out = document.getElementById("findout");
  inp.addEventListener("input", function(){
    var q = inp.value.trim().toUpperCase().replace(/\s+/g, " ");
    if(q.length < 3){ out.textContent = ""; return; }
    var hits = [];
    Object.keys(ENDICOTT).forEach(function(day){
      ENDICOTT[day].forEach(function(st){
        if(st.toUpperCase().indexOf(q) !== -1) hits.push(day + ": " + st);
      });
    });
    out.textContent = hits.length ? "Archived match — " + hits.join("  ·  ") : "No Endicott street matches that name. Check the spelling, or use the village schedule above.";
  });
})();
