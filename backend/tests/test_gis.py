import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.main import app
from app.db.session import Base, get_db

SQLALCHEMY_DATABASE_URL = "sqlite:///:memory:"
engine = create_engine(
    SQLALCHEMY_DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=StaticPool,
)
TestingSessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


@pytest.fixture(scope="function")
def db_session():
    Base.metadata.create_all(bind=engine)
    db = TestingSessionLocal()
    try:
        yield db
    finally:
        db.close()
        Base.metadata.drop_all(bind=engine)


@pytest.fixture(scope="function")
def client(db_session):
    def override_get_db():
        try:
            yield db_session
        finally:
            pass

    app.dependency_overrides[get_db] = override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


def get_auth_header(client, email="gis_farmer@agrinexus.ai"):
    client.post("/api/v1/auth/register", json={"email": email, "password": "password123", "full_name": "GIS Farmer"})
    login_res = client.post("/api/v1/auth/login", json={"email": email, "password": "password123"})
    token = login_res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


# Sample valid 4-point polygon around Coimbatore, Tamil Nadu (approx 15-20 hectares)
SAMPLE_POLYGON = {
    "type": "Polygon",
    "coordinates": [
        [
            [76.9550, 11.0150],
            [76.9590, 11.0150],
            [76.9590, 11.0190],
            [76.9550, 11.0190],
            [76.9550, 11.0150],
        ]
    ]
}

# Self-intersecting bowtie polygon (invalid topology)
SELF_INTERSECTING_POLYGON = {
    "type": "Polygon",
    "coordinates": [
        [
            [76.9550, 11.0150],
            [76.9590, 11.0190],
            [76.9550, 11.0190],
            [76.9590, 11.0150],
            [76.9550, 11.0150],
        ]
    ]
}


def test_calculate_polygon_area_endpoint(client):
    """Test geodesic area, acre, and hectare calculation."""
    res = client.post("/api/v1/gis/calculate-area", json={"boundary_geojson": SAMPLE_POLYGON})
    assert res.status_code == 200
    data = res.json()
    assert data["area_hectares"] > 0
    assert data["area_acres"] > 0
    assert data["perimeter_meters"] > 0
    assert "centroid" in data
    assert 11.0 < data["centroid"]["latitude"] < 11.1
    assert 76.9 < data["centroid"]["longitude"] < 77.0
    assert "validation" in data
    assert data["validation"]["is_valid"] is True


def test_calculate_polygon_area_invalid_rejection(client):
    """Test rejection of malformed or self-intersecting polygon."""
    res = client.post("/api/v1/gis/calculate-area", json={"boundary_geojson": {"type": "Polygon", "coordinates": []}})
    assert res.status_code in [400, 422]

    # Test self-intersecting boundary
    res_self = client.post("/api/v1/gis/calculate-area", json={"boundary_geojson": SELF_INTERSECTING_POLYGON})
    assert res_self.status_code in [400, 422]


def test_validate_boundary_endpoint(client):
    """Test validation endpoint without saving."""
    res = client.post("/api/v1/gis/validate-boundary", json={"boundary_geojson": SAMPLE_POLYGON})
    assert res.status_code == 200
    val = res.json()
    assert val["is_valid"] is True
    assert val["vertex_count"] >= 4
    assert val["has_self_intersections"] is False

    # Check invalid self-intersecting polygon
    res_invalid = client.post("/api/v1/gis/validate-boundary", json={"boundary_geojson": SELF_INTERSECTING_POLYGON})
    assert res_invalid.status_code == 200
    val_inv = res_invalid.json()
    assert val_inv["is_valid"] is False
    assert val_inv["has_self_intersections"] is True


def test_nationwide_location_search(client):
    """Test nationwide search by State, District, Taluk, Village, PIN code and GPS coordinates."""
    # 1. State search
    res = client.get("/api/v1/gis/search-locations?query=Punjab")
    assert res.status_code == 200
    results = res.json()
    assert len(results) > 0
    assert any("Punjab" in r["name"] for r in results)

    # 2. District search
    res_dist = client.get("/api/v1/gis/search-locations?query=Pollachi")
    assert res_dist.status_code == 200
    res_dist_data = res_dist.json()
    assert len(res_dist_data) > 0
    assert any("Pollachi" in r["name"] for r in res_dist_data)

    # 3. PIN code search
    res_pin = client.get("/api/v1/gis/search-locations?query=641001")
    assert res_pin.status_code == 200
    pin_data = res_pin.json()
    assert len(pin_data) > 0
    assert any("Coimbatore" in r["display_name"] for r in pin_data)

    # 4. GPS Coordinates parsing
    res_coords = client.get("/api/v1/gis/search-locations?query=11.0168,76.9558")
    assert res_coords.status_code == 200
    coord_data = res_coords.json()
    assert len(coord_data) > 0
    assert coord_data[0]["category"] == "coordinates"
    assert abs(coord_data[0]["lat"] - 11.0168) < 0.001


def test_elevation_profile_endpoint(client):
    """Test elevation transect profile calculation."""
    res = client.get("/api/v1/gis/elevation-profile?start_lat=11.0150&start_lon=76.9550&end_lat=11.0190&end_lon=76.9590&steps=10")
    assert res.status_code == 200
    data = res.json()
    assert "points" in data
    assert len(data["points"]) == 11
    assert data["min_elevation"] > 0
    assert data["max_elevation"] >= data["min_elevation"]
    assert "avg_slope_percent" in data


def test_street_view_availability_endpoint(client):
    """Test street view coverage detection."""
    # Coimbatore urban center
    res = client.get("/api/v1/gis/street-view-availability?latitude=11.0168&longitude=76.9558")
    assert res.status_code == 200
    data = res.json()
    assert "is_available" in data
    assert "coverage_status" in data
    assert "message" in data


def test_water_intelligence_endpoint(client):
    """Test water resources intelligence endpoint."""
    payload = {
        "latitude": 11.0168,
        "longitude": 76.9558,
        "radius_meters": 10000,
    }
    res = client.post("/api/v1/gis/water-intelligence", json=payload)
    assert res.status_code == 200
    data = res.json()
    assert "water_bodies" in data
    assert len(data["water_bodies"]) > 0
    assert "water_accessibility" in data
    assert "water_availability" in data
    assert "disclaimer" in data["water_availability"]
    assert "water_requirement_guidance" in data


def test_save_farm_and_subfield_boundary(client):
    """Test saving polygon boundary to a farm and sub-field in PostGIS/SQLite database."""
    headers = get_auth_header(client)

    # 1. Create Farm
    create_res = client.post(
        "/api/v1/farms/",
        json={"name": "Kovai Agro Plot", "location_name": "Coimbatore"},
        headers=headers,
    )
    farm_id = create_res.json()["id"]

    # 2. Save Boundary to Farm
    save_res = client.put(
        f"/api/v1/gis/farms/{farm_id}/boundary",
        json={"boundary_geojson": SAMPLE_POLYGON},
        headers=headers,
    )
    assert save_res.status_code == 200
    updated_farm = save_res.json()
    assert updated_farm["total_area_hectares"] > 0
    assert updated_farm["latitude"] is not None
    assert updated_farm["longitude"] is not None
    assert updated_farm["boundary_geojson"] == SAMPLE_POLYGON

    # 3. Create a Sub-Field under this Farm
    field_create_res = client.post(
        f"/api/v1/farms/{farm_id}/fields",
        json={"name": "North Paddy Parcel", "field_type": "wetland", "soil_type": "Clayey Loam"},
        headers=headers,
    )
    assert field_create_res.status_code in [200, 201]
    field_id = field_create_res.json()["id"]

    # 4. Save Boundary to Sub-Field
    field_boundary_res = client.put(
        f"/api/v1/gis/fields/{field_id}/boundary",
        json={"boundary_geojson": SAMPLE_POLYGON},
        headers=headers,
    )
    assert field_boundary_res.status_code == 200
    updated_field = field_boundary_res.json()
    assert updated_field["area_hectares"] > 0
    assert updated_field["boundary_geojson"] == SAMPLE_POLYGON
