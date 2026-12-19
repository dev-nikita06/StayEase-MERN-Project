import { useState } from "react";
import "./OwnerAddPG.css";
import { useNavigate } from "react-router-dom";
import { createPG, uploadPGImages } from "../services/pgService";

const availableAmenities = [
  "Wi-Fi",
  "AC",
  "Laundry",
  "Parking",
  "CCTV",
  "Food Included",
  "Attached Bathroom",
  "Power Backup",
  "RO Water",
  "Study Table",
  "Wardrobe",
  "Housekeeping",
  "Gym",
  "Common Kitchen",
  "Refrigerator",
  "TV",
  "Hot Water",
  "Biometric Entry",
];

function OwnerAddPG() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: "",
    street: "",
    city: "",
    state: "",
    pincode: "",
    rent: "",
    description: "",
    amenities: [],
  });

  const [images, setImages] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));
  };

  const handleAmenityChange = (event) => {
    const { value, checked } = event.target;

    setFormData((previousData) => ({
      ...previousData,
      amenities: checked
        ? [...previousData.amenities, value]
        : previousData.amenities.filter(
            (amenity) => amenity !== value
          ),
    }));
  };

  const handleImageChange = (event) => {
    const selectedImages = Array.from(event.target.files || []);
    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    const allowedExtensions = [".jpg", ".jpeg", ".png", ".webp"];
    const invalidImage = selectedImages.find((file) => {
      const extension = file.name
        .slice(file.name.lastIndexOf("."))
        .toLowerCase();
      return (
        !allowedExtensions.includes(extension) ||
        (file.type && !allowedTypes.includes(file.type))
      );
    });

    if (invalidImage) {
      alert("Only JPG, JPEG, PNG and WEBP photos are allowed.");
      event.target.value = "";
      setImages([]);
      return;
    }
    if (selectedImages.some((file) => file.size > 5 * 1024 * 1024)) {
      alert("Each photo must be 5 MB or smaller.");
      event.target.value = "";
      setImages([]);
      return;
    }
    setImages(selectedImages);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    let createdPGId = "";
    try {
      if (!localStorage.getItem("token")) {
        alert("Please login as an owner first.");
        navigate("/login");
        return;
      }

      setSubmitting(true);
      const pgData = {
        name: formData.name.trim(),
        address: {
          street: formData.street.trim(),
          city: formData.city.trim(),
          state: formData.state.trim(),
          pincode: formData.pincode.trim(),
        },
        rent: Number(formData.rent),
        description: formData.description.trim(),
        amenities: formData.amenities,
      };

      const response = await createPG(pgData);
      createdPGId = response.pg?._id;
      if (!createdPGId) {
        throw new Error("PG was created, but its identifier was not returned.");
      }

      if (images.length > 0) {
        await uploadPGImages(createdPGId, images);
      }

      alert(response.message || "PG and photos added successfully!");
      navigate("/listings");
    } catch (error) {
      console.error("Create PG error:", error);
      if (createdPGId) {
        alert(
          "Your PG was created, but its photos could not be uploaded. " +
            "You can upload them from Owner Dashboard → My PG Listings."
        );
        navigate("/owner/dashboard/pgs");
      } else {
        alert(
          error.response?.data?.message ||
            error.message ||
            "Unable to add PG. Please try again."
        );
      }
    } finally {
      setSubmitting(false);
    }
  };
  return (
    <div className="owner-pg-page">
      <div className="owner-pg-container">
        <div className="owner-pg-heading">
          <h1>Add Your PG</h1>
          <p>
            List your property and connect with tenants looking
            for a place to call home.
          </p>
        </div>

        <form
          className="owner-pg-form"
          onSubmit={handleSubmit}
        >
          {/* PG Name */}
          <div className="form-group">
            <label htmlFor="name">PG Name *</label>
            <input
              type="text"
              id="name"
              name="name"
              placeholder="e.g. Sunshine PG"
              value={formData.name}
              onChange={handleChange}
              required
            />
          </div>

          {/* Street Address */}
          <div className="form-group">
            <label htmlFor="street">Street / Locality *</label>
            <input
              type="text"
              id="street"
              name="street"
              placeholder="e.g. Arera Colony"
              value={formData.street}
              onChange={handleChange}
              required
            />
          </div>

          {/* City and State */}
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="city">City *</label>
              <input
                type="text"
                id="city"
                name="city"
                placeholder="e.g. Bhopal"
                value={formData.city}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="state">State *</label>
              <input
                type="text"
                id="state"
                name="state"
                placeholder="e.g. Madhya Pradesh"
                value={formData.state}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          {/* PIN Code and Rent */}
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="pincode">PIN Code *</label>
              <input
                type="text"
                id="pincode"
                name="pincode"
                placeholder="6-digit PIN code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                value={formData.pincode}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="rent">Monthly Rent (₹) *</label>
              <input
                type="number"
                id="rent"
                name="rent"
                placeholder="e.g. 6500"
                min="1"
                value={formData.rent}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          {/* Amenities */}
          <div className="form-group">
            <label>Amenities</label>
            <p className="form-hint">
              Select all facilities available at your PG.
            </p>

            <div className="amenities-options">
              {availableAmenities.map((amenity) => (
                <label
                  key={amenity}
                  className="amenity-option"
                >
                  <input
                    type="checkbox"
                    name="amenities"
                    value={amenity}
                    checked={formData.amenities.includes(amenity)}
                    onChange={handleAmenityChange}
                  />
                  <span>{amenity}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Description */}
          <div className="form-group">
            <label htmlFor="description">
              PG Description *
            </label>
            <textarea
              id="description"
              name="description"
              placeholder="Describe the rooms, location, facilities, house rules, and nearby places..."
              rows={5}
              maxLength={1000}
              value={formData.description}
              onChange={handleChange}
              required
            />
            <small>
              {formData.description.length}/1000 characters
            </small>
          </div>

          {/* Upload Images */}
          <div className="form-group">
            <label htmlFor="images">Upload PG Photos *</label>
            <input
              type="file"
              id="images"
              name="images"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              multiple
              required
              onChange={handleImageChange}
            />
            <small>
              Select photos of your rooms and facilities.
            </small>

            {images.length > 0 && (
              <p className="selected-images">
                {images.length} photo(s) selected
              </p>
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            className="owner-pg-submit"
            disabled={submitting}
          >
            {submitting ? "Adding PG..." : "Add PG"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default OwnerAddPG;