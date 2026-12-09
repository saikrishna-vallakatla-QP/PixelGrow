
document.addEventListener("DOMContentLoaded", () => {
    const form = document.querySelector("form");

    if (!form) {
        console.error("Enquiry form not found.");
        return;
    }

    let isSubmitting = false;

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (isSubmitting) return;

        const submitButton = form.querySelector(
            'button[type="submit"], input[type="submit"]'
        );

        const originalButtonText = submitButton
            ? submitButton.textContent
            : "";

        const formData = new FormData(form);

        const enquiry = {
            fullName: formData.get("fullName")?.trim() || "",
            mobile: formData.get("mobile")?.trim() || "",
            email: formData.get("email")?.trim() || "",
            service: formData.get("service")?.trim() || "",
            message: formData.get("message")?.trim() || ""
        };

        // Basic frontend validation
        if (
            !enquiry.fullName ||
            !enquiry.mobile ||
            !enquiry.email ||
            !enquiry.service ||
            !enquiry.message
        ) {
            showMessage("Please fill in all required fields.", "error");
            return;
        }

        isSubmitting = true;

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.textContent = "Submitting...";
        }

        try {
            const response = await fetch("/api/enquiries", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(enquiry)
            });

            // Read response as text first to avoid JSON parsing errors
            const responseText = await response.text();

            let data;

            try {
                data = JSON.parse(responseText);
            } catch (error) {
                throw new Error(
                    "Server returned an invalid response. Please try again."
                );
            }

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Unable to submit your enquiry."
                );
            }

            showMessage(
                data.message || "Your enquiry was submitted successfully!",
                "success"
            );

            form.reset();

        } catch (error) {
            console.error("Enquiry submission error:", error);

            showMessage(
                error.message || "Something went wrong. Please try again.",
                "error"
            );

        } finally {
            isSubmitting = false;

            if (submitButton) {
                submitButton.disabled = false;
                submitButton.textContent = originalButtonText;
            }
        }
    });

    function showMessage(message, type) {
        let messageBox = document.getElementById("form-message");

        if (!messageBox) {
            messageBox = document.createElement("div");
            messageBox.id = "form-message";
            messageBox.setAttribute("role", "status");
            form.appendChild(messageBox);
        }

        messageBox.textContent = message;
        messageBox.className = `form-message ${type}`;
        messageBox.style.display = "block";
    }
});
