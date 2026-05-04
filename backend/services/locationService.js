const axios = require('axios');

const parseLocation = async (lat, lng) => {
  try {
    const res = await axios.get(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, {
      headers: {
        'User-Agent': 'ImmigratorApp/1.0'
      }
    });
    if (!res.data || !res.data.address) return null;

    const address = res.data.address;

    // Nominatim keys can vary widely. We map them to our strict hierarchy.
    const rawCountry = address.country;
    const rawState = address.state || address.region || address.province;
    const rawCity = address.city || address.town || address.village || address.municipality;
    const rawDistrict = address.city_district || address.borough || address.suburb || address.county;
    const rawLocality = address.neighbourhood || address.quarter || address.hamlet || address.residential || address.road;

    const normalize = (str) => str ? str.toLowerCase().trim() : null;

    return {
      country: { name: rawCountry, normalized_name: normalize(rawCountry) },
      state: { name: rawState, normalized_name: normalize(rawState) },
      city: { name: rawCity, normalized_name: normalize(rawCity) },
      district: { name: rawDistrict, normalized_name: normalize(rawDistrict) },
      locality: { name: rawLocality, normalized_name: normalize(rawLocality) },
      lat: parseFloat(lat),
      lng: parseFloat(lng)
    };
  } catch (error) {
    console.error("Error parsing location:", error.message);
    return null;
  }
};

module.exports = { parseLocation };
