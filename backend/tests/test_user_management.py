"""Test suite for Admin User Management features (Iteration 3)"""
import pytest
import requests
import os

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL')
if not BASE_URL:
    pytest.fail("EXPO_PUBLIC_BACKEND_URL not set")
BASE_URL = BASE_URL.rstrip('/')

# Test data
ADMIN_EMAIL = "admin@esencia.com"
ADMIN_PASSWORD = "admin123"
CUSTOMER_EMAIL = "cliente@test.com"
CUSTOMER_PASSWORD = "test123"

# Storage for tokens and IDs
admin_token = None
customer_token = None
created_admin_id = None
created_customer_id = None


class TestUserManagement:
    """Admin user management endpoint tests"""

    def test_01_admin_login(self, api_client):
        """Login as admin to get token"""
        global admin_token
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200, f"Admin login failed: {response.text}"
        admin_token = response.json()["token"]
        print("✓ Admin login successful")

    def test_02_get_all_users(self, api_client):
        """Test GET /api/admin/all-users"""
        if not admin_token:
            pytest.skip("Admin token not available")
        
        response = api_client.get(f"{BASE_URL}/api/admin/all-users", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        assert response.status_code == 200, f"Get all users failed: {response.text}"
        
        data = response.json()
        assert isinstance(data, list), "Response should be a list"
        assert len(data) >= 2, "Should have at least admin and customer users"
        
        # Verify structure
        user = data[0]
        assert "id" in user
        assert "email" in user
        assert "name" in user
        assert "role" in user
        assert "points" in user
        assert "created_at" in user
        assert "password_hash" not in user, "Password hash should be excluded"
        
        # Verify sorting by created_at (most recent first)
        # Just check that created_at exists for all users
        for u in data:
            assert "created_at" in u
        
        # Check we have both admin and customer users
        roles = [u["role"] for u in data]
        assert "admin" in roles, "Should have at least one admin"
        assert "customer" in roles, "Should have at least one customer"
        
        print(f"✓ GET /api/admin/all-users working. Found {len(data)} users")

    def test_03_create_admin_success(self, api_client):
        """Test POST /api/admin/create-admin with valid data"""
        global created_admin_id
        if not admin_token:
            pytest.skip("Admin token not available")
        
        new_admin_email = f"test_admin_{os.urandom(4).hex()}@esencia.com"
        
        response = api_client.post(f"{BASE_URL}/api/admin/create-admin", 
            json={
                "email": new_admin_email,
                "password": "admin456",
                "name": "TEST_Admin_User"
            },
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Create admin failed: {response.text}"
        
        data = response.json()
        assert "id" in data
        assert data["email"] == new_admin_email
        assert data["name"] == "TEST_Admin_User"
        assert data["role"] == "admin", "New user should have admin role"
        assert "created_at" in data
        assert "password_hash" not in data, "Password hash should not be in response"
        
        created_admin_id = data["id"]
        
        # Verify with GET /api/admin/all-users
        get_response = api_client.get(f"{BASE_URL}/api/admin/all-users", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        all_users = get_response.json()
        created_user = next((u for u in all_users if u["id"] == created_admin_id), None)
        assert created_user is not None, "Created admin should appear in all users list"
        assert created_user["role"] == "admin"
        
        print(f"✓ POST /api/admin/create-admin working. Created: {new_admin_email}")

    def test_04_create_admin_duplicate_email(self, api_client):
        """Test POST /api/admin/create-admin with duplicate email"""
        if not admin_token:
            pytest.skip("Admin token not available")
        
        response = api_client.post(f"{BASE_URL}/api/admin/create-admin",
            json={
                "email": ADMIN_EMAIL,  # Existing admin email
                "password": "test123",
                "name": "Duplicate"
            },
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 400, "Should reject duplicate email"
        assert "already registered" in response.json()["detail"].lower()
        print("✓ Duplicate email correctly rejected")

    def test_05_update_user_name(self, api_client):
        """Test PUT /api/admin/user/{id} - update name"""
        if not admin_token or not created_admin_id:
            pytest.skip("Admin token or created admin ID not available")
        
        response = api_client.put(f"{BASE_URL}/api/admin/user/{created_admin_id}",
            json={"name": "TEST_Admin_Updated"},
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Update user name failed: {response.text}"
        
        data = response.json()
        assert data["name"] == "TEST_Admin_Updated"
        assert data["id"] == created_admin_id
        
        # Verify with GET
        get_response = api_client.get(f"{BASE_URL}/api/admin/all-users", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        all_users = get_response.json()
        updated_user = next((u for u in all_users if u["id"] == created_admin_id), None)
        assert updated_user["name"] == "TEST_Admin_Updated"
        
        print("✓ Update user name working")

    def test_06_update_user_email(self, api_client):
        """Test PUT /api/admin/user/{id} - update email"""
        if not admin_token or not created_admin_id:
            pytest.skip("Admin token or created admin ID not available")
        
        new_email = f"updated_admin_{os.urandom(4).hex()}@esencia.com"
        
        response = api_client.put(f"{BASE_URL}/api/admin/user/{created_admin_id}",
            json={"email": new_email},
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Update user email failed: {response.text}"
        
        data = response.json()
        assert data["email"] == new_email
        assert data["id"] == created_admin_id
        
        # Verify with GET
        get_response = api_client.get(f"{BASE_URL}/api/admin/all-users", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        all_users = get_response.json()
        updated_user = next((u for u in all_users if u["id"] == created_admin_id), None)
        assert updated_user["email"] == new_email
        
        print(f"✓ Update user email working. New email: {new_email}")

    def test_07_update_user_role_to_customer(self, api_client):
        """Test PUT /api/admin/user/{id} - change role from admin to customer"""
        if not admin_token or not created_admin_id:
            pytest.skip("Admin token or created admin ID not available")
        
        response = api_client.put(f"{BASE_URL}/api/admin/user/{created_admin_id}",
            json={"role": "customer"},
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Update user role failed: {response.text}"
        
        data = response.json()
        assert data["role"] == "customer", "Role should be changed to customer"
        assert data["id"] == created_admin_id
        
        # Verify with GET
        get_response = api_client.get(f"{BASE_URL}/api/admin/all-users", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        all_users = get_response.json()
        updated_user = next((u for u in all_users if u["id"] == created_admin_id), None)
        assert updated_user["role"] == "customer"
        
        print("✓ Update user role working (admin -> customer)")

    def test_08_update_user_role_to_admin(self, api_client):
        """Test PUT /api/admin/user/{id} - change role back to admin"""
        if not admin_token or not created_admin_id:
            pytest.skip("Admin token or created admin ID not available")
        
        response = api_client.put(f"{BASE_URL}/api/admin/user/{created_admin_id}",
            json={"role": "admin"},
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Update user role failed: {response.text}"
        
        data = response.json()
        assert data["role"] == "admin"
        
        print("✓ Update user role working (customer -> admin)")

    def test_09_update_user_invalid_role(self, api_client):
        """Test PUT /api/admin/user/{id} with invalid role"""
        if not admin_token or not created_admin_id:
            pytest.skip("Admin token or created admin ID not available")
        
        response = api_client.put(f"{BASE_URL}/api/admin/user/{created_admin_id}",
            json={"role": "superadmin"},
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 400, "Should reject invalid role"
        assert "customer or admin" in response.json()["detail"].lower()
        print("✓ Invalid role correctly rejected")

    def test_10_update_user_duplicate_email(self, api_client):
        """Test PUT /api/admin/user/{id} with email already in use"""
        if not admin_token or not created_admin_id:
            pytest.skip("Admin token or created admin ID not available")
        
        response = api_client.put(f"{BASE_URL}/api/admin/user/{created_admin_id}",
            json={"email": CUSTOMER_EMAIL},  # Existing customer email
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 400, "Should reject duplicate email"
        assert "already in use" in response.json()["detail"].lower()
        print("✓ Duplicate email update correctly rejected")

    def test_11_update_user_nonexistent(self, api_client):
        """Test PUT /api/admin/user/{id} with non-existent user ID"""
        if not admin_token:
            pytest.skip("Admin token not available")
        
        fake_id = "00000000-0000-0000-0000-000000000000"
        response = api_client.put(f"{BASE_URL}/api/admin/user/{fake_id}",
            json={"name": "Test"},
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 404, "Should return 404 for non-existent user"
        print("✓ Non-existent user update correctly rejected")

    def test_12_delete_user_success(self, api_client):
        """Test DELETE /api/admin/user/{id} and verify user removed"""
        if not admin_token or not created_admin_id:
            pytest.skip("Admin token or created admin ID not available")
        
        # Delete user
        response = api_client.delete(f"{BASE_URL}/api/admin/user/{created_admin_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Delete user failed: {response.text}"
        
        data = response.json()
        assert "message" in data
        assert "deleted" in data["message"].lower()
        
        # Verify user no longer in all users list
        get_response = api_client.get(f"{BASE_URL}/api/admin/all-users", headers={
            "Authorization": f"Bearer {admin_token}"
        })
        all_users = get_response.json()
        deleted_user = next((u for u in all_users if u["id"] == created_admin_id), None)
        assert deleted_user is None, "Deleted user should not appear in users list"
        
        print(f"✓ DELETE /api/admin/user/{created_admin_id} working. User deleted and verified.")

    def test_13_delete_user_nonexistent(self, api_client):
        """Test DELETE /api/admin/user/{id} with non-existent user"""
        if not admin_token:
            pytest.skip("Admin token not available")
        
        fake_id = "00000000-0000-0000-0000-000000000000"
        response = api_client.delete(f"{BASE_URL}/api/admin/user/{fake_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 404, "Should return 404 for non-existent user"
        print("✓ Delete non-existent user correctly rejected")

    def test_14_customer_cannot_access_user_management(self, api_client):
        """Test that customer token cannot access user management endpoints"""
        global customer_token
        
        # Login as customer
        login_response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": CUSTOMER_EMAIL,
            "password": CUSTOMER_PASSWORD
        })
        assert login_response.status_code == 200
        customer_token = login_response.json()["token"]
        
        # Try to access admin endpoints
        get_response = api_client.get(f"{BASE_URL}/api/admin/all-users", headers={
            "Authorization": f"Bearer {customer_token}"
        })
        assert get_response.status_code == 403, "Customer should not access admin endpoints"
        
        create_response = api_client.post(f"{BASE_URL}/api/admin/create-admin",
            json={"email": "test@test.com", "password": "test", "name": "Test"},
            headers={"Authorization": f"Bearer {customer_token}"}
        )
        assert create_response.status_code == 403
        
        print("✓ Customer access control working correctly")


class TestPointsRemoval:
    """Test add/remove points functionality"""

    def test_15_admin_login_for_points(self, api_client):
        """Login as admin"""
        global admin_token
        response = api_client.post(f"{BASE_URL}/api/auth/login", json={
            "email": ADMIN_EMAIL,
            "password": ADMIN_PASSWORD
        })
        assert response.status_code == 200
        admin_token = response.json()["token"]
        print("✓ Admin login successful")

    def test_16_create_test_customer_for_points(self, api_client):
        """Create a test customer for points manipulation"""
        global created_customer_id
        
        test_email = f"test_customer_points_{os.urandom(4).hex()}@test.com"
        
        response = api_client.post(f"{BASE_URL}/api/auth/register", json={
            "email": test_email,
            "password": "test123",
            "name": "TEST_Customer_Points"
        })
        assert response.status_code == 200
        created_customer_id = response.json()["user"]["id"]
        print(f"✓ Test customer created: {test_email}")

    def test_17_add_points_positive(self, api_client):
        """Test POST /api/admin/points with positive value (add points)"""
        if not admin_token or not created_customer_id:
            pytest.skip("Admin token or customer ID not available")
        
        # Get initial points
        get_response = api_client.get(f"{BASE_URL}/api/admin/customer/{created_customer_id}", 
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        initial_points = get_response.json()["points"]
        
        # Add points
        points_to_add = 10
        response = api_client.post(f"{BASE_URL}/api/admin/points",
            json={
                "user_id": created_customer_id,
                "points": points_to_add,
                "reason": "TEST_Purchase"
            },
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Add points failed: {response.text}"
        
        data = response.json()
        assert "customer" in data
        assert data["customer"]["points"] == initial_points + points_to_add
        
        # Verify with GET
        verify_response = api_client.get(f"{BASE_URL}/api/admin/customer/{created_customer_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert verify_response.json()["points"] == initial_points + points_to_add
        
        print(f"✓ Add points working. Points: {initial_points} -> {initial_points + points_to_add}")

    def test_18_remove_points_negative(self, api_client):
        """Test POST /api/admin/points with negative value (remove points)"""
        if not admin_token or not created_customer_id:
            pytest.skip("Admin token or customer ID not available")
        
        # Get current points
        get_response = api_client.get(f"{BASE_URL}/api/admin/customer/{created_customer_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        current_points = get_response.json()["points"]
        assert current_points >= 5, "Customer should have at least 5 points for this test"
        
        # Remove points (negative value)
        points_to_remove = -5
        response = api_client.post(f"{BASE_URL}/api/admin/points",
            json={
                "user_id": created_customer_id,
                "points": points_to_remove,
                "reason": "[Descuento] Correction"
            },
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200, f"Remove points failed: {response.text}"
        
        data = response.json()
        assert "customer" in data
        expected_points = current_points + points_to_remove  # Adding negative = subtraction
        assert data["customer"]["points"] == expected_points, f"Expected {expected_points}, got {data['customer']['points']}"
        
        # Verify with GET
        verify_response = api_client.get(f"{BASE_URL}/api/admin/customer/{created_customer_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert verify_response.json()["points"] == expected_points
        
        print(f"✓ Remove points working. Points: {current_points} -> {expected_points}")

    def test_19_remove_all_points(self, api_client):
        """Test removing points down to 0"""
        if not admin_token or not created_customer_id:
            pytest.skip("Admin token or customer ID not available")
        
        # Get current points
        get_response = api_client.get(f"{BASE_URL}/api/admin/customer/{created_customer_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        current_points = get_response.json()["points"]
        
        # Remove all points
        response = api_client.post(f"{BASE_URL}/api/admin/points",
            json={
                "user_id": created_customer_id,
                "points": -current_points,
                "reason": "[Descuento] Reset to zero"
            },
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        
        data = response.json()
        assert data["customer"]["points"] == 0, "Points should be 0"
        
        print(f"✓ Remove all points working. Points: {current_points} -> 0")

    def test_20_cleanup_test_customer(self, api_client):
        """Cleanup: Delete test customer"""
        if not admin_token or not created_customer_id:
            pytest.skip("Admin token or customer ID not available")
        
        response = api_client.delete(f"{BASE_URL}/api/admin/user/{created_customer_id}",
            headers={"Authorization": f"Bearer {admin_token}"}
        )
        assert response.status_code == 200
        print("✓ Test customer cleaned up")


@pytest.fixture
def api_client():
    """Shared requests session"""
    session = requests.Session()
    session.headers.update({"Content-Type": "application/json"})
    return session
