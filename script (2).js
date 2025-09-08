const searchBtn = document.getElementById('searchbtn');
const cafeInput = document.getElementById('cafeInput');
const resultDiv = document.getElementById('result');
const heading = document.getElementById('headings');

// Enter key also triggers search
cafeInput.addEventListener('keypress', function (e) {
  if (e.key === "Enter") {
    e.preventDefault();
    searchBtn.click();
  }
});

searchBtn.addEventListener('click', async () => {
  const location = cafeInput.value.trim();
  if (!location) {
    alert("Please enter a location!");
    return;
  }

  try {
    // Step 1: Geocode location
    const geoRes = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(location)}`
    );
    const geoData = await geoRes.json();

    if (geoData.length === 0) {
      resultDiv.innerHTML = "<p>❌ PLEASE ENTER A CORRECT LOCATION !!!</p>";
      return;
    }

    const lat = parseFloat(geoData[0].lat);
    const lon = parseFloat(geoData[0].lon);

    // Update heading with searched location
    heading.textContent = `${location} Nearby Cafes`;

    // Step 2: Overpass query (~2km bounding box)
    const latMin = lat - 0.02;
    const lonMin = lon - 0.02;
    const latMax = lat + 0.02;
    const lonMax = lon + 0.02;

    const query = `[out:json];
      node["amenity"="cafe"]["name"!~"Starbucks|Tim Hortons|undefined"](${latMin},${lonMin},${latMax},${lonMax});
      out;`;
    const url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`;

    const cafeRes = await fetch(url);
    const cafeData = await cafeRes.json();

    // Clear old results
    resultDiv.innerHTML = "";
    document.querySelector(".cafe-container").style.display = "none";

    // ✅ Group cafes by name
    const grouped = {};

    // Step 3: Add custom cafes (fuzzy match: contains location keyword)
    const cityKey = location.toLowerCase();
    for (const [key, cafes] of Object.entries(customCafes)) {
      if (cityKey.includes(key)) {
        cafes.forEach(cafe => {
          if (!grouped[cafe.name]) grouped[cafe.name] = [];
          grouped[cafe.name].push({
            street: cafe.street,
            housenumber: cafe.housenumber,
            city: cafe.city
          });
        });
      }
    }

    // Step 4: Add cafes from Overpass API
    if (cafeData.elements && cafeData.elements.length > 0) {
      cafeData.elements.forEach(cafe => {
        const name = cafe.tags.name || "Unnamed Cafe";
        const street = cafe.tags["addr:street"] || "";
        const housenumber = cafe.tags["addr:housenumber"] || "";
        const city = cafe.tags["addr:city"] || "";

        // Skip cafes with no useful info
        if (!street && !housenumber && !city) return;

        if (!grouped[name]) grouped[name] = [];
        grouped[name].push({ street, housenumber, city });
      });
    }

    // ✅ Render results
    if (Object.keys(grouped).length === 0) {
      resultDiv.innerHTML = "<p>No cafes found nearby.</p>";
      return;
    }

    for (const [name, locations] of Object.entries(grouped)) {
      const div = document.createElement("div");
      div.className = "cafe-result";
      div.innerHTML = `
        <h4>${name} (${locations.length} location${locations.length > 1 ? "s" : ""})</h4>
        <ul>
          ${locations
            .map(l => {
              let address = [l.housenumber, l.street, l.city].filter(Boolean).join(", ");
              return `<li>${address || "(no address available)"}</li>`;
            })
            .join("")}
        </ul>
      `;
      resultDiv.appendChild(div);
    }
  } catch (err) {
    console.error(err);
    resultDiv.innerHTML = "<p>⚠️ Something went wrong! Please try again.</p>";
  }
});
